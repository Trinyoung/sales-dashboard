export interface Product {
  _id: string;
  name: string;
  code: string;
  barcode: string;
  price: number;
  stock: number;
  salesQuantity: number;
  salesAmount: number;
  purchaseQuantity: number;
  purchaseAmount: number;
  profit: number;
  profitRate: number;
}
