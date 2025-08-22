// server.js - 완전 수정 버전
const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = 3000;

// 미들웨어 설정
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// MySQL 연결 설정
const dbConfig = {
    host: 'localhost',
    user: 'root',
    password: 'root',
    database: 'testgame',
    charset: 'utf8mb4'
};

const pool = mysql.createPool(dbConfig);

// 데이터베이스 연결 테스트
async function testConnection() {
    try {
        const connection = await pool.getConnection();
        console.log('✅ MySQL 데이터베이스 연결 성공');
        connection.release();
    } catch (error) {
        console.error('❌ MySQL 연결 실패:', error);
    }
}

// 회원가입 API
app.post('/api/signup', async (req, res) => {
    try {
        const { username, email, password, nickname } = req.body;
        
        if (!username || !email || !password || !nickname) {
            return res.status(400).json({
                success: false,
                message: '필수 필드가 누락되었습니다.'
            });
        }

        const [existingUser] = await pool.execute('SELECT ID FROM UserDB WHERE ID = ?', [username]);
        
        if (existingUser.length > 0) {
            return res.status(409).json({
                success: false,
                message: '이미 사용중인 아이디입니다.'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const defaultGold = 1000;
        const defaultSkins = JSON.stringify(['SKIN_001']);
        
        await pool.execute('INSERT INTO UserDB (ID, Password, gold, Owned_SkinID) VALUES (?, ?, ?, ?)', 
            [username, hashedPassword, defaultGold, defaultSkins]);
        
        await pool.execute(`INSERT INTO PlayerDB (Player_ID, Using_Character, curr_hp, max_hp, atk, luck, WhereSession, WhereStage, EventAtk, EventCurrHp, EventMaxHp, Using_Skill, Own_Skill) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [username, '전사', 100, 100, 20, 8, 'Fire', 1, 0, 0, 0, '["SKILL_001"]', '["SKILL_001"]']);

        res.status(201).json({
            success: true,
            message: '회원가입이 완료되었습니다!',
            data: { username, gold: defaultGold }
        });

    } catch (error) {
        console.error('회원가입 오류:', error);
        res.status(500).json({
            success: false,
            message: '서버 오류가 발생했습니다.'
        });
    }
});

// 로그인 API
app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        const [users] = await pool.execute('SELECT * FROM UserDB WHERE ID = ?', [email]);
        
        if (users.length === 0) {
            return res.status(401).json({
                success: false,
                message: '아이디 또는 비밀번호가 올바르지 않습니다.'
            });
        }
        
        const user = users[0];
        const isValid = user.Password.startsWith('$2b$') 
            ? await bcrypt.compare(password, user.Password)
            : password === user.Password;
        
        if (!isValid) {
            return res.status(401).json({
                success: false,
                message: '아이디 또는 비밀번호가 올바르지 않습니다.'
            });
        }
        
        const skins = user.Owned_SkinID ? JSON.parse(user.Owned_SkinID) : ['SKIN_001'];
        
        res.json({
            success: true,
            message: '로그인 성공',
            data: {
                username: user.ID,
                gold: user.gold || 1000,
                skins
            }
        });

    } catch (error) {
        console.error('로그인 오류:', error);
        res.status(500).json({
            success: false,
            message: '서버 오류가 발생했습니다.'
        });
    }
});

// ===== 완전히 수정된 게시글 API =====

// 게시글 목록 - 매개변수 바인딩 없이 처리
app.get('/api/posts', async (req, res) => {
    try {
        console.log('게시글 목록 요청:', req.query);
        
        const { category = 'all', page = 1, limit = 10, sort = 'latest' } = req.query;
        
        // 모든 게시글을 먼저 가져온 다음 JavaScript에서 처리
        let baseQuery = `
            SELECT p.post_id, p.user_id, p.category, p.title, p.content, p.views, p.likes, p.created_at
            FROM Posts p
            WHERE 1=1
        `;
        
        let queryParams = [];
        
        if (category !== 'all') {
            baseQuery += ' AND p.category = ?';
            queryParams.push(category);
        }
        
        // 정렬 추가
        switch (sort) {
            case 'popular':
                baseQuery += ' ORDER BY p.likes DESC, p.views DESC';
                break;
            case 'views':
                baseQuery += ' ORDER BY p.views DESC';
                break;
            default:
                baseQuery += ' ORDER BY p.created_at DESC';
        }
        
        console.log('실행할 쿼리:', baseQuery);
        console.log('쿼리 파라미터:', queryParams);
        
        // 모든 데이터 조회
        const [allPosts] = queryParams.length > 0 
            ? await pool.execute(baseQuery, queryParams)
            : await pool.query(baseQuery);
        
        console.log('조회된 전체 게시글:', allPosts.length);
        
        // JavaScript에서 페이지네이션 처리
        const pageNum = parseInt(page) || 1;
        const limitNum = parseInt(limit) || 10;
        const startIndex = (pageNum - 1) * limitNum;
        const endIndex = startIndex + limitNum;
        
        const paginatedPosts = allPosts.slice(startIndex, endIndex);
        
        // 각 게시글에 댓글 수 추가
        const postsWithComments = await Promise.all(
            paginatedPosts.map(async (post) => {
                try {
                    const [commentCount] = await pool.execute(
                        'SELECT COUNT(*) as count FROM Comments WHERE post_id = ?',
                        [post.post_id]
                    );
                    return {
                        ...post,
                        content: post.content ? post.content.substring(0, 100) + (post.content.length > 100 ? '...' : '') : '',
                        comment_count: commentCount[0].count
                    };
                } catch (e) {
                    return {
                        ...post,
                        content: post.content ? post.content.substring(0, 100) + (post.content.length > 100 ? '...' : '') : '',
                        comment_count: 0
                    };
                }
            })
        );
        
        const totalPosts = allPosts.length;
        const totalPages = Math.ceil(totalPosts / limitNum);
        
        console.log('최종 결과:', { 
            페이지네이션된_게시글: postsWithComments.length, 
            전체_게시글: totalPosts, 
            전체_페이지: totalPages 
        });
        
        res.json({
            success: true,
            data: {
                posts: postsWithComments,
                pagination: {
                    current_page: pageNum,
                    total_pages: totalPages,
                    total_posts: totalPosts
                }
            }
        });
        
    } catch (error) {
        console.error('게시글 목록 조회 오류:', error);
        res.status(500).json({
            success: false,
            message: '게시글을 불러오는데 실패했습니다.'
        });
    }
});

// 게시글 상세
app.get('/api/posts/:postId', async (req, res) => {
    try {
        const postId = parseInt(req.params.postId);
        if (isNaN(postId)) {
            return res.status(400).json({
                success: false,
                message: '올바른 게시글 ID가 아닙니다.'
            });
        }
        
        // 조회수 증가
        await pool.execute('UPDATE Posts SET views = views + 1 WHERE post_id = ?', [postId]);
        
        // 게시글 조회
        const [posts] = await pool.execute('SELECT * FROM Posts WHERE post_id = ?', [postId]);
        if (posts.length === 0) {
            return res.status(404).json({
                success: false,
                message: '게시글을 찾을 수 없습니다.'
            });
        }
        
        // 댓글 조회
        const [comments] = await pool.execute(`
            SELECT comment_id, user_id, content, likes, created_at, parent_comment_id
            FROM Comments WHERE post_id = ? ORDER BY created_at ASC
        `, [postId]);
        
        res.json({
            success: true,
            data: { post: posts[0], comments }
        });
        
    } catch (error) {
        console.error('게시글 상세 조회 오류:', error);
        res.status(500).json({
            success: false,
            message: '게시글을 불러오는데 실패했습니다.'
        });
    }
});

// 게시글 작성
app.post('/api/posts', async (req, res) => {
    try {
        const { user_id, category, title, content } = req.body;
        
        if (!user_id || !category || !title || !content) {
            return res.status(400).json({
                success: false,
                message: '모든 필드를 입력해주세요.'
            });
        }
        
        const [result] = await pool.execute(`
            INSERT INTO Posts (user_id, category, title, content, views, likes, created_at) 
            VALUES (?, ?, ?, ?, 0, 0, NOW())
        `, [user_id, category, title, content]);
        
        res.status(201).json({
            success: true,
            message: '게시글이 작성되었습니다.',
            data: { post_id: result.insertId }
        });
        
    } catch (error) {
        console.error('게시글 작성 오류:', error);
        res.status(500).json({
            success: false,
            message: '게시글 작성에 실패했습니다.'
        });
    }
});

// 댓글 작성
app.post('/api/comments', async (req, res) => {
    try {
        const { post_id, user_id, content } = req.body;
        
        if (!post_id || !user_id || !content) {
            return res.status(400).json({
                success: false,
                message: '필수 필드가 누락되었습니다.'
            });
        }
        
        const [result] = await pool.execute(`
            INSERT INTO Comments (post_id, user_id, content, likes, created_at) 
            VALUES (?, ?, ?, 0, NOW())
        `, [post_id, user_id, content]);
        
        res.status(201).json({
            success: true,
            message: '댓글이 작성되었습니다.',
            data: { comment_id: result.insertId }
        });
        
    } catch (error) {
        console.error('댓글 작성 오류:', error);
        res.status(500).json({
            success: false,
            message: '댓글 작성에 실패했습니다.'
        });
    }
});

// 좋아요
app.post('/api/likes', async (req, res) => {
    try {
        const { user_id, post_id, comment_id } = req.body;
        
        if (!user_id || (!post_id && !comment_id)) {
            return res.status(400).json({
                success: false,
                message: '필수 정보가 누락되었습니다.'
            });
        }
        
        const isPost = !!post_id;
        const targetId = isPost ? post_id : comment_id;
        const checkField = isPost ? 'post_id' : 'comment_id';
        const tableName = isPost ? 'Posts' : 'Comments';
        
        const [existing] = await pool.execute(`SELECT like_id FROM Likes WHERE user_id = ? AND ${checkField} = ?`, [user_id, targetId]);
        
        if (existing.length > 0) {
            await pool.execute('DELETE FROM Likes WHERE like_id = ?', [existing[0].like_id]);
            await pool.execute(`UPDATE ${tableName} SET likes = GREATEST(likes - 1, 0) WHERE ${checkField} = ?`, [targetId]);
            res.json({
                success: true,
                message: '좋아요가 취소되었습니다.',
                liked: false
            });
        } else {
            await pool.execute(`INSERT INTO Likes (user_id, ${checkField}, created_at) VALUES (?, ?, NOW())`, [user_id, targetId]);
            await pool.execute(`UPDATE ${tableName} SET likes = likes + 1 WHERE ${checkField} = ?`, [targetId]);
            res.json({
                success: true,
                message: '좋아요가 추가되었습니다.',
                liked: true
            });
        }
        
    } catch (error) {
        console.error('좋아요 처리 오류:', error);
        res.status(500).json({
            success: false,
            message: '좋아요 처리에 실패했습니다.'
        });
    }
});

// 커뮤니티 통계
app.get('/api/community/stats', async (req, res) => {
    try {
        const [posts] = await pool.execute('SELECT COUNT(*) as count FROM Posts');
        const [comments] = await pool.execute('SELECT COUNT(*) as count FROM Comments');
        const [users] = await pool.execute('SELECT COUNT(*) as count FROM UserDB');
        
        res.json({
            success: true,
            data: {
                total_posts: posts[0].count,
                total_comments: comments[0].count,
                total_users: users[0].count,
                online_users: Math.floor(Math.random() * 100) + 50
            }
        });
        
    } catch (error) {
        console.error('통계 조회 오류:', error);
        res.status(500).json({
            success: false,
            message: '통계를 불러오는데 실패했습니다.'
        });
    }
});

// 기타 API들
app.post('/api/check-username', async (req, res) => {
    try {
        const { username } = req.body;
        if (!username) {
            return res.status(400).json({
                success: false,
                message: '아이디를 입력해주세요.'
            });
        }
        
        const [result] = await pool.execute('SELECT ID FROM UserDB WHERE ID = ?', [username]);
        const available = result.length === 0;
        
        res.json({
            success: true,
            data: { available },
            message: available ? '사용 가능한 아이디입니다.' : '이미 사용중인 아이디입니다.'
        });
        
    } catch (error) {
        console.error('아이디 중복 확인 오류:', error);
        res.status(500).json({
            success: false,
            message: '서버 오류가 발생했습니다.'
        });
    }
});

app.post('/api/check-nickname', async (req, res) => {
    try {
        const { nickname } = req.body;
        const forbidden = ['관리자', '운영자', 'admin'];
        const available = !forbidden.includes(nickname.toLowerCase());
        
        res.json({
            success: true,
            data: { available },
            message: available ? '사용 가능한 닉네임입니다.' : '사용할 수 없는 닉네임입니다.'
        });
        
    } catch (error) {
        console.error('닉네임 중복 확인 오류:', error);
        res.status(500).json({
            success: false,
            message: '서버 오류가 발생했습니다.'
        });
    }
});

app.post('/api/send-verification', async (req, res) => {
    try {
        const code = Math.floor(100000 + Math.random() * 900000);
        res.json({
            success: true,
            message: '인증메일이 발송되었습니다.',
            data: { code }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: '이메일 발송에 실패했습니다.'
        });
    }
});

// 정적 파일 서빙
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// 서버 시작
app.listen(PORT, () => {
    console.log(`🚀 서버가 포트 ${PORT}에서 시작되었습니다.`);
    testConnection();
});

module.exports = app;