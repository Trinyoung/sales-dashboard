// 测试商品接口
// 使用方法: node test-product-api.js

const BASE_URL = 'http://localhost:3000'; // 后端服务器地址

async function testProductAPI() {
  try {
    console.log('正在调用商品接口: GET /product');
    console.log('请求URL:', `${BASE_URL}/product`);
    
    const params = new URLSearchParams({
      page: '1',
      pageSize: '10',
    });
    
    const url = `${BASE_URL}/product?${params.toString()}`;
    console.log('完整URL:', url);
    console.log('---\n');
    
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });
    
    console.log('响应状态:', response.status, response.statusText);
    console.log('响应头:', Object.fromEntries(response.headers.entries()));
    console.log('---\n');
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('错误响应:', errorText);
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    
    console.log('接口返回结果:');
    console.log(JSON.stringify(data, null, 2));
    console.log('---\n');
    
    // 分析返回数据结构
    console.log('数据结构分析:');
    if (Array.isArray(data)) {
      console.log('- 返回类型: 数组');
      console.log('- 数组长度:', data.length);
      if (data.length > 0) {
        console.log('- 第一个元素结构:', Object.keys(data[0]));
        console.log('- 第一个元素示例:', JSON.stringify(data[0], null, 2));
      }
    } else if (data && typeof data === 'object') {
      console.log('- 返回类型: 对象');
      console.log('- 对象键:', Object.keys(data));
      
      if (data.list || data.result) {
        const list = data.list || data.result;
        console.log('- 列表数据:', Array.isArray(list) ? `数组，长度: ${list.length}` : typeof list);
        if (Array.isArray(list) && list.length > 0) {
          console.log('- 列表第一个元素结构:', Object.keys(list[0]));
        }
      }
      
      if (data.total !== undefined) {
        console.log('- 总数:', data.total);
      }
    }
    
  } catch (error) {
    console.error('请求失败:', error.message);
    if (error.cause) {
      console.error('错误原因:', error.cause);
    }
    console.error('\n提示: 请确保后端服务器运行在 http://localhost:3000');
  }
}

// 运行测试
testProductAPI();
