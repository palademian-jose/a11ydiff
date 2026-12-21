export interface Product {
  id: string;
  name: string;
  price: number;
  tag: string;
  stock: number;
}

export const PRODUCTS: Product[] = [
  { id: 'mug', name: 'Stoneware mug', price: 14, tag: 'Kitchen', stock: 12 },
  { id: 'lamp', name: 'Desk lamp', price: 48, tag: 'Office', stock: 3 },
  { id: 'rug', name: 'Wool rug', price: 120, tag: 'Living', stock: 0 },
  { id: 'pot', name: 'Plant pot', price: 22, tag: 'Garden', stock: 31 },
  { id: 'pen', name: 'Fountain pen', price: 35, tag: 'Office', stock: 8 },
  { id: 'jar', name: 'Storage jar', price: 9, tag: 'Kitchen', stock: 54 },
];

export const PIXEL =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="80" height="80"%3E%3Crect width="80" height="80" fill="%23a8b5a2"/%3E%3C/svg%3E';
