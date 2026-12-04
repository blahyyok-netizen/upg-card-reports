import type { Resource } from './upg/types';
import { currentPeriod } from './dates';

type Row = Record<string, unknown>;

// Вигадані демо-дані. Не містять реальних компаній, карток чи адрес.
const baseHistory: Row[] = [
  { id: 1001, card_id: 1, card_number: '000 001', card_holder: '---', card_owner: 'ТОВ «Демо»', fuel_id: 5, fuel: 'Дизельне пальне', price: '52.90', amount: '40.00', total: '2116.00', service_station: 'АЗС №1 Київ', address: 'м. Київ', transaction_time: '08:15:00' },
  { id: 1002, card_id: 1, card_number: '000 001', card_holder: '---', card_owner: 'ТОВ «Демо»', fuel_id: 5, fuel: 'Дизельне пальне', price: '52.90', amount: '35.50', total: '1877.95', service_station: 'АЗС №1 Київ', address: 'м. Київ', transaction_time: '18:40:10' },
  { id: 1003, card_id: 2, card_number: '000 002', card_holder: '---', card_owner: 'ТОВ «Демо»', fuel_id: 5, fuel: 'Дизельне пальне', price: '53.90', amount: '60.00', total: '3234.00', service_station: 'АЗС №2 Київ', address: 'м. Київ', transaction_time: '09:05:44' },
  { id: 1004, card_id: 1, card_number: '000 001', card_holder: '---', card_owner: 'ТОВ «Демо»', fuel_id: 5, fuel: 'Дизельне пальне', price: '54.90', amount: '42.00', total: '2305.80', service_station: 'АЗС №1 Київ', address: 'м. Київ', transaction_time: '17:22:31' },
  { id: 1005, card_id: 2, card_number: '000 002', card_holder: '---', card_owner: 'ТОВ «Демо»', fuel_id: 5, fuel: 'Дизельне пальне', price: '54.90', amount: '38.75', total: '2127.38', service_station: 'АЗС №2 Київ', address: 'м. Київ', transaction_time: '11:47:02' },
];

const HISTORY_DAYS = [2, 9, 16, 23, 30];

export function generateDemoHistory(now: Date = new Date()): Row[] {
  const period = currentPeriod(now);
  const prefix = period.from.slice(0, 7);
  const lastDay = Number(period.to.slice(8, 10));
  return baseHistory.map((row, index) => ({
    ...row,
    transaction_date: `${prefix}-${String(Math.min(HISTORY_DAYS[index], lastDay)).padStart(2, '0')}`,
  }));
}

export const mockData: Record<Resource, Row[]> = {
  balance: [
    { client_name: 'ТОВ «Демо»', code_edroup: '00000000', account_number: 'ДЕМО/UAH', title: 'Грошовий рахунок', balance: '125400.00', overdraft: '500000.00', day_limit: '0.00', day_limit_reset: '0.00', month_limit: '0.00', month_limit_reset: '0.00' },
  ],
  cards: [
    { card_id: 1, card_number: '000 001', card_name: 'АА0001', card_status: 'активна', begin_date: '2024-01-01', end_date: '2030-12-31', limits: [{ limit_title: 'Дизельне пальне', limit_type: 'Грошовий', last_limit_update: '2024-11-13 10:38:14', day_limit: 20000, day_limit_rest: 20000, week_limit: 0, week_limit_rest: 0, month_limit: 0, month_limit_rest: 0, use_total_limit: false, total_limit_rest: 0 }] },
    { card_id: 2, card_number: '000 002', card_name: 'АА0002', card_status: 'активна', begin_date: '2024-02-01', end_date: '2030-12-31', limits: [{ limit_title: 'Дизельне пальне', limit_type: 'Грошовий', last_limit_update: '2024-11-13 10:38:14', day_limit: 20000, day_limit_rest: 20000, week_limit: 0, week_limit_rest: 0, month_limit: 0, month_limit_rest: 0, use_total_limit: false, total_limit_rest: 0 }] },
  ],
  'card-history': [],
  coupons: [
    { client_name: 'ТОВ «Демо»', code_edroup: '00000000', coupon_number: '100 000 001', coupon_nominal: '10 літрів', volume: '10.00', coupon_goods: 'Бензин А-95E', end_date: '2025-03-14', coupon_status: 'активний' },
    { client_name: 'ТОВ «Демо»', code_edroup: '00000000', coupon_number: '100 000 002', coupon_nominal: '20 літрів', volume: '20.00', coupon_goods: 'Бензин А-95E', end_date: '2024-09-02', coupon_status: 'прострочений' },
  ],
  'coupons-history': [
    { client_name: 'ТОВ «Демо»', coupon_number: '100 000 003', date: '2024-01-06 04:04:48', service_station: 'АЗС №1 Київ', address: 'м. Київ', coupon_goods: 'Газ', volume: '20.00' },
    { client_name: 'ТОВ «Демо»', coupon_number: '100 000 004', date: '2024-01-09 15:12:10', service_station: 'АЗС №2 Київ', address: 'м. Київ', coupon_goods: 'Дизельне пальне', volume: '10.00' },
  ],
};

export function demoRows(resource: Resource, now: Date = new Date()): Row[] {
  if (resource === 'card-history') return generateDemoHistory(now);
  return mockData[resource];
}
