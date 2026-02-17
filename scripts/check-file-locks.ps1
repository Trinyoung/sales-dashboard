# PowerShell 脚本：检查文件被哪个进程占用
# 使用方法: .\scripts\check-file-locks.ps1 -Path "C:\Users\luqingyang\AppData\Roaming\销售数据分析系统\playwright-data\meituan"

param(
    [Parameter(Mandatory=$true)]
    [string]$Path
)

Write-Host "正在检查路径: $Path" -ForegroundColor Cyan

if (-not (Test-Path $Path)) {
    Write-Host "路径不存在: $Path" -ForegroundColor Red
    exit 1
}

# 方法1: 使用 Get-Process 和 Get-Item 检查
Write-Host "`n=== 方法1: 检查进程和文件句柄 ===" -ForegroundColor Yellow

# 获取所有可能相关的进程
$chromeProcesses = Get-Process | Where-Object {
    $_.ProcessName -like "*chrome*" -or 
    $_.ProcessName -like "*chromium*" -or
    $_.ProcessName -like "*electron*"
}

Write-Host "找到相关进程:" -ForegroundColor Green
foreach ($proc in $chromeProcesses) {
    Write-Host "  - PID: $($proc.Id), 名称: $($proc.ProcessName), 路径: $($proc.Path)" -ForegroundColor White
}

# 方法2: 尝试使用 openfiles 命令（需要管理员权限）
Write-Host "`n=== 方法2: 使用 openfiles 检查（需要管理员权限）===" -ForegroundColor Yellow
try {
    $openFiles = openfiles /query /fo csv | ConvertFrom-Csv
    $lockedFiles = $openFiles | Where-Object { $_.'Accessed By' -ne $null -and $_.'Opened File' -like "*$Path*" }
    
    if ($lockedFiles) {
        Write-Host "找到被占用的文件:" -ForegroundColor Red
        foreach ($file in $lockedFiles) {
            Write-Host "  文件: $($file.'Opened File')" -ForegroundColor White
            Write-Host "  进程: $($file.'Accessed By')" -ForegroundColor White
            Write-Host "  模式: $($file.'Open Mode')" -ForegroundColor White
            Write-Host ""
        }
    } else {
        Write-Host "未找到被占用的文件（可能需要管理员权限）" -ForegroundColor Yellow
    }
} catch {
    Write-Host "openfiles 命令失败（可能需要管理员权限）: $_" -ForegroundColor Yellow
}

# 方法3: 尝试删除文件，看具体哪个文件失败
Write-Host "`n=== 方法3: 尝试删除文件，找出具体被占用的文件 ===" -ForegroundColor Yellow

function Test-FileLock {
    param([string]$filePath)
    
    try {
        $file = [System.IO.File]::Open($filePath, 'Open', 'ReadWrite', 'None')
        $file.Close()
        return $false
    } catch {
        return $true
    }
}

function Get-LockedFiles {
    param([string]$dirPath)
    
    $lockedFiles = @()
    
    try {
        $items = Get-ChildItem -Path $dirPath -Recurse -File -ErrorAction SilentlyContinue
        foreach ($item in $items) {
            if (Test-FileLock $item.FullName) {
                $lockedFiles += $item.FullName
            }
        }
    } catch {
        Write-Host "检查文件时出错: $_" -ForegroundColor Red
    }
    
    return $lockedFiles
}

$lockedFiles = Get-LockedFiles -dirPath $Path

if ($lockedFiles.Count -gt 0) {
    Write-Host "找到被锁定的文件:" -ForegroundColor Red
    foreach ($file in $lockedFiles) {
        Write-Host "  - $file" -ForegroundColor White
        
        # 尝试使用 handle.exe (Sysinternals) 查找占用进程
        if (Test-Path "C:\Sysinternals\handle.exe") {
            try {
                $handleOutput = & "C:\Sysinternals\handle.exe" $file 2>&1
                Write-Host "    占用进程: $handleOutput" -ForegroundColor Yellow
            } catch {
                Write-Host "    无法确定占用进程（需要 handle.exe）" -ForegroundColor Yellow
            }
        }
    }
} else {
    Write-Host "未找到被锁定的文件" -ForegroundColor Green
}

# 方法4: 检查目录本身是否被锁定
Write-Host "`n=== 方法4: 检查目录是否被锁定 ===" -ForegroundColor Yellow
try {
    $testFile = Join-Path $Path "test_delete.tmp"
    New-Item -Path $testFile -ItemType File -Force | Out-Null
    Remove-Item -Path $testFile -Force
    Write-Host "目录可以写入和删除文件" -ForegroundColor Green
} catch {
    Write-Host "目录被锁定: $_" -ForegroundColor Red
}

Write-Host "`n=== 建议的解决方案 ===" -ForegroundColor Cyan
Write-Host "1. 关闭所有 Chrome/Chromium/Electron 进程" -ForegroundColor White
Write-Host "2. 使用任务管理器查找并终止相关进程" -ForegroundColor White
Write-Host "3. 如果仍然无法删除，重启计算机" -ForegroundColor White
Write-Host "4. 或者使用 Unlocker 工具强制删除" -ForegroundColor White
