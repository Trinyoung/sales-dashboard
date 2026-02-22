import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
// import antdStyleImport from "vite-plugin-antd-style";
import path from 'path';
import { fileURLToPath } from 'url';

// import styleImport from "vite-plugin-style-import";
// https://vite.dev/config/
const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [
    react(),
    // antdStyleImport({
    //   theme: "default", // 选择 Ant Design 主题
    // }),
  ],
  css: {
    preprocessorOptions: {
      less: {
        javascriptEnabled: true, // 允许 JavaScript 变量
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      // AI-enhanced BI 服务代理（数据导入2）- 已禁用
      // '/api/v1': {
      //   target: 'http://127.0.0.1:8000', // 使用 127.0.0.1 而不是 localhost，避免 IPv6 连接问题
      //   changeOrigin: true,
      //   timeout: 30000, // 30秒超时（文件上传可能需要更长时间）
      //   configure: (proxy) => {
      //     proxy.on('error', (err, req, res) => {
      //       console.error('[AI-enhanced BI Proxy Error]', err.message);
      //       console.error('[AI-enhanced BI Proxy Error] Request URL:', req.url);
      //       if (!res.headersSent) {
      //         res.writeHead(500, {
      //           'Content-Type': 'application/json',
      //         });
      //         res.end(JSON.stringify({
      //           error: '代理错误：无法连接到 AI-enhanced BI 服务',
      //           message: '请确保 AI-enhanced BI 服务运行在 http://127.0.0.1:8000 或 http://localhost:8000',
      //           details: err.message
      //         }));
      //       }
      //     });
      //     proxy.on('proxyReq', (proxyReq, req) => {
      //       console.log(`[AI-enhanced BI Proxy] ${req.method} ${req.url} -> ${proxyReq.path}`);
      //     });
      //     proxy.on('proxyRes', (proxyRes, req) => {
      //       console.log(`[AI-enhanced BI Proxy Response] ${req.url} -> ${proxyRes.statusCode}`);
      //     });
      //   },
      // },
      // 原有后端服务代理
      '/api': {
        target: 'http://localhost:3000', // 后端服务器地址
        changeOrigin: true,
        // secure: false, // 如果是 https 接口，需要配置这个参数
        timeout: 10000, // 10秒超时
        rewrite: path => {
          // 移除 /api 前缀
          const newPath = path.replace(/^\/api/, '');
          console.log(`[Proxy] ${path} -> ${newPath}`);
          return newPath;
        },
        configure: proxy => {
          proxy.on('error', (err, req, res) => {
            console.error('[Proxy Error]', err.message);
            console.error('[Proxy Error] Request URL:', req.url);
            // 如果后端服务器未运行，返回友好的错误信息
            if (!res.headersSent) {
              res.writeHead(500, {
                'Content-Type': 'application/json',
              });
              res.end(
                JSON.stringify({
                  error: '代理错误：无法连接到后端服务器',
                  message: '请确保后端服务器运行在 http://localhost:3000',
                  details: err.message,
                })
              );
            }
          });
          proxy.on('proxyReq', (proxyReq, req) => {
            console.log(
              `[Proxy Request] ${req.method} ${req.url} -> ${proxyReq.path}`
            );
          });
          proxy.on('proxyRes', (proxyRes, req) => {
            console.log(
              `[Proxy Response] ${req.url} -> ${proxyRes.statusCode}`
            );
          });
        },
        ws: true, // 代理 websockets
      },
    },
  },
});
