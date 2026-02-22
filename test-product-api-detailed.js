// 详细测试商品接口
// 使用方法: node test-product-api-detailed.js

const BASE_URL = 'http://localhost:3000';

async function testWithParams(params, description) {
  try {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`测试: ${description}`);
    console.log(`参数:`, params);

    const queryString = new URLSearchParams(params).toString();
    const url = `${BASE_URL}/product${queryString ? '?' + queryString : ''}`;
    console.log(`请求URL: ${url}`);

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    console.log(`响应状态: ${response.status} ${response.statusText}`);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('错误响应:', errorText);
      return;
    }

    const data = await response.json();
    console.log(`返回数据类型: ${Array.isArray(data) ? '数组' : typeof data}`);
    console.log(`返回数据:`, JSON.stringify(data, null, 2));

    // 分析数据结构
    if (Array.isArray(data)) {
      console.log(`- 数组长度: ${data.length}`);
      if (data.length > 0) {
        console.log(`- 第一个元素键:`, Object.keys(data[0]));
      }
    } else if (data && typeof data === 'object') {
      console.log(`- 对象键:`, Object.keys(data));
      if (data.list) {
        console.log(
          `- list 类型: ${Array.isArray(data.list) ? '数组' : typeof data.list}`
        );
        console.log(
          `- list 长度: ${Array.isArray(data.list) ? data.list.length : 'N/A'}`
        );
      }
      if (data.result) {
        console.log(
          `- result 类型: ${Array.isArray(data.result) ? '数组' : typeof data.result}`
        );
        console.log(
          `- result 长度: ${Array.isArray(data.result) ? data.result.length : 'N/A'}`
        );
      }
      if (data.total !== undefined) {
        console.log(`- total: ${data.total}`);
      }
      if (data.data) {
        console.log(
          `- data 类型: ${Array.isArray(data.data) ? '数组' : typeof data.data}`
        );
      }
    }
  } catch (error) {
    console.error(`请求失败: ${error.message}`);
  }
}

async function runAllTests() {
  console.log('开始测试商品接口 /product');
  console.log(`后端地址: ${BASE_URL}`);

  // 测试1: 无参数
  await testWithParams({}, '无参数请求');

  // 测试2: 带分页参数
  await testWithParams({ page: '1', pageSize: '10' }, '带分页参数');

  // 测试3: 带搜索参数
  await testWithParams({ search: '' }, '带空搜索参数');

  // 测试4: 所有参数
  await testWithParams(
    {
      page: '1',
      pageSize: '10',
      search: '',
      sort: '{}',
    },
    '所有参数'
  );

  // 测试5: 尝试不同的路径
  console.log(`\n${'='.repeat(60)}`);
  console.log('测试其他可能的路径...');

  const alternativePaths = ['/api/product', '/products', '/api/products'];
  for (const path of alternativePaths) {
    try {
      const url = `${BASE_URL}${path}`;
      console.log(`\n尝试路径: ${url}`);
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        console.log(`✓ 成功! 返回:`, JSON.stringify(data).substring(0, 200));
      } else {
        console.log(`✗ 状态码: ${response.status}`);
      }
    } catch (error) {
      console.log(`✗ 错误: ${error.message}`);
    }
  }

  console.log(`\n${'='.repeat(60)}`);
  console.log('测试完成');
}

runAllTests();
