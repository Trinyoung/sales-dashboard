import { PaymentMethod } from './model';

export const paymentMethodMap: Record<PaymentMethod, string> = {
  [PaymentMethod.Cash]: '现金',
  [PaymentMethod.WeChat]: '微信',
  [PaymentMethod.Alipay]: '支付宝',
  [PaymentMethod.BankCard]: '银行卡',
  [PaymentMethod.Other]: '其他',
};
