require('dotenv').config();
const PORT = process.env.PORT || 3000;
const app = require('./app');
const axios = require('axios');

app.listen(PORT, () => {
    console.log(`Server started on port ${PORT}`);
    
    // Tự động ping chính mình mỗi 14 phút nếu đang chạy trên Render để tránh sleep
    const url = process.env.RENDER_EXTERNAL_URL;
    if (url) {
        console.log(`Self-ping keep-alive initialized for: ${url}`);
        setInterval(async () => {
            try {
                await axios.get(`${url}/ping`);
                console.log('Self-pinged successfully to keep server awake.');
            } catch (error) {
                console.error('Self-ping failed:', error.message);
            }
        }, 14 * 60 * 1000); // 14 phút
    }
});
