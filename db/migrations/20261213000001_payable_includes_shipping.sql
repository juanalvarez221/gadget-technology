-- El total a cobrar (subtotal_cop) incluye el envío desde 20261209000001.
-- La regla de cupones exigía subtotal = productos - descuento y rechazaba
-- cualquier pedido con envío. Los pedidos existentes tienen shipping_cop = 0,
-- así que siguen cumpliendo la regla nueva.
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_payable_matches;
ALTER TABLE orders
  ADD CONSTRAINT orders_payable_matches
    CHECK (subtotal_cop = merchandise_cop - discount_cop + shipping_cop);
