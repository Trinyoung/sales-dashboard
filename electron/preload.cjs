const { contextBridge, ipcRenderer } = require('electron');

console.log('[Preload] Preload 脚本开始加载...');
console.log('[Preload] contextBridge:', typeof contextBridge);
console.log('[Preload] ipcRenderer:', typeof ipcRenderer);

try {
  contextBridge.exposeInMainWorld('electron', {
    send: (channel, data) => ipcRenderer.send(channel, data),
    receive: (channel, callback) =>
      ipcRenderer.on(channel, (event, ...args) => callback(...args)),

    // Playwright 相关 API
    playwright: {
      // 初始化
      initialize: () => ipcRenderer.invoke('playwright:initialize'),

      // 登录相关
      login: options => ipcRenderer.invoke('playwright:login', options),
      checkLogin: platform =>
        ipcRenderer.invoke('playwright:checkLogin', platform),
      sendCode: (platform, mobile) =>
        ipcRenderer.invoke('playwright:sendCode', platform, mobile),
      logout: platform => ipcRenderer.invoke('playwright:logout', platform),
      checkPlatformCookies: platform =>
        ipcRenderer.invoke('check-platform-cookies', platform),
      getJdOrderCurl: options =>
        ipcRenderer.invoke('playwright:getJdOrderCurl', options),
      getJdStationNo: () => ipcRenderer.invoke('playwright:getJdStationNo'),
      setJdStationNo: stationNo =>
        ipcRenderer.invoke('playwright:setJdStationNo', stationNo),

      // 同步相关
      syncOrders: options =>
        ipcRenderer.invoke('playwright:syncOrders', options),
      syncDateRange: options =>
        ipcRenderer.invoke('playwright:syncDateRange', options),
      checkSyncLogin: platform =>
        ipcRenderer.invoke('playwright:checkSyncLogin', platform),
      // 定时同步任务
      schedulerStart: () => ipcRenderer.invoke('playwright:scheduler:start'),
      schedulerStop: () => ipcRenderer.invoke('playwright:scheduler:stop'),
      schedulerGetStatus: () =>
        ipcRenderer.invoke('playwright:scheduler:getStatus'),
      schedulerSetConfig: config =>
        ipcRenderer.invoke('playwright:scheduler:setConfig', config),
      schedulerRunNow: () => ipcRenderer.invoke('playwright:scheduler:runNow'),

      // 登录事件监听
      onLoginStatus: callback => {
        ipcRenderer.on('playwright:login:status', (_, data) => callback(data));
      },
      onLoginError: callback => {
        ipcRenderer.on('playwright:login:error', (_, data) => callback(data));
      },

      // 同步事件监听
      onSyncStatus: callback => {
        ipcRenderer.on('playwright:sync:status', (_, data) => callback(data));
      },
      onSyncError: callback => {
        ipcRenderer.on('playwright:sync:error', (_, data) => callback(data));
      },

      // 移除登录事件监听
      removeLoginStatusListener: callback => {
        ipcRenderer.removeListener('playwright:login:status', callback);
      },
      removeLoginErrorListener: callback => {
        ipcRenderer.removeListener('playwright:login:error', callback);
      },

      // 移除同步事件监听
      removeSyncStatusListener: callback => {
        ipcRenderer.removeListener('playwright:sync:status', callback);
      },
      removeSyncErrorListener: callback => {
        ipcRenderer.removeListener('playwright:sync:error', callback);
      },
    },
  });

  console.log('[Preload] ✓ window.electron 已成功暴露到主世界');
} catch (error) {
  console.error('[Preload] ❌ 暴露 window.electron 失败:', error);
}
