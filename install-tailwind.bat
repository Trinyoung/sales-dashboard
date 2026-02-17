@echo off
echo 正在安装 Tailwind CSS 依赖...
echo.
echo 请确保已关闭所有 Electron 和 Node 进程
echo.
pause

pnpm add -D tailwindcss postcss autoprefixer

if %errorlevel% equ 0 (
    echo.
    echo 安装成功！
    echo.
) else (
    echo.
    echo 安装失败，请尝试：
    echo 1. 关闭所有 Electron 和 Node 进程
    echo 2. 以管理员身份运行此脚本
    echo 3. 或者手动运行: pnpm add -D tailwindcss postcss autoprefixer
    echo.
)

pause

