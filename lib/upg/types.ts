export type Resource = 'balance' | 'cards' | 'card-history' | 'coupons' | 'coupons-history';

export interface BalanceRow {
  client_name: string;
  code_edroup: string;
  account_number: string;
  title: string;
  balance: string;
  overdraft: string;
  day_limit: string;
  day_limit_reset: string;
  month_limit: string;
  month_limit_reset: string;
}

export interface CardLimit {
  limit_title: string;
  limit_type: string;
  last_limit_update: string;
  day_limit: number;
  day_limit_rest: number;
  week_limit: number;
  week_limit_rest: number;
  month_limit: number;
  month_limit_rest: number;
  use_total_limit: boolean;
  total_limit_rest: number;
}

export interface CardRow {
  card_id: number;
  card_number: string;
  card_name: string;
  card_status: string;
  begin_date: string;
  end_date: string;
  limits: CardLimit[];
}

export interface CardHistoryRow {
  id: number;
  card_id: number;
  card_number: string;
  card_holder: string;
  card_owner: string;
  fuel_id: number;
  fuel: string;
  price: string;
  amount: string;
  total: string;
  service_station: string;
  address: string;
  transaction_date: string;
  transaction_time: string;
}

export interface CouponRow {
  client_name: string;
  code_edroup: string;
  coupon_number: string;
  coupon_nominal: string;
  volume: string;
  coupon_goods: string;
  end_date: string;
  coupon_status: string;
}

export interface CouponHistoryRow {
  client_name: string;
  code_edroup: string;
  coupon_number: string;
  date: string;
  service_station: string;
  address: string;
  coupon_goods: string;
  volume: string;
}

export interface Links {
  first: string | null;
  last: string | null;
  prev: string | null;
  next: string | null;
}

export interface ApiResponse<T> {
  data: T[];
  links?: Links;
  meta?: Record<string, unknown>;
}
