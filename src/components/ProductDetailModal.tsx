import React, { useState } from 'react';
import { Business, ProductItem, Order } from '../types';
import { formatNaira } from '../utils/rules';
import { 
  X, 
  Truck, 
  Store, 
  CheckCircle, 
  Minus, 
  Plus, 
  ShoppingBag,
  Clock,
  MapPin
} from 'lucide-react';

interface ProductDetailModalProps {
  business: Business;
  product: ProductItem;
  onClose: () => void;
  onPlaceOrder: (order: Order) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  business,
  product,
  onClose,
  onPlaceOrder,
}) => {
  const [quantity, setQuantity] = useState<number>(1);
  const [fulfilment, setFulfilment] = useState<'pickup' | 'delivery'>('delivery');
  const [deliveryAddress, setDeliveryAddress] = useState<string>('Block 4, Flat B, Lagos Road, Benson, Ikorodu');
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);

  const unitPriceNaira = product.priceKobo / 100;
  const totalPriceNaira = unitPriceNaira * quantity;

  const handleOrderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      buyerId: 'cust-current',
      buyerName: '[Customer] Max',
      sellerBusinessId: business.id,
      businessName: business.brandName,
      items: [
        {
          productId: product.id,
          productName: product.name,
          quantity,
          unitPriceNaira,
        },
      ],
      fulfilment,
      deliveryAddress: fulfilment === 'delivery' ? deliveryAddress : undefined,
      totalNaira: totalPriceNaira,
      status: 'pending',
      autoCloseAt: 'Auto-closes 48 hours after dispatch',
      createdAt: new Date().toISOString(),
    };

    onPlaceOrder(newOrder);
    setIsSubmitted(true);
    setTimeout(() => {
      onClose();
    }, 1400);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-md bg-[#F6F1E7] rounded-3xl shadow-2xl overflow-hidden border border-[#E5DED0]">
        
        {/* Header */}
        <div className="p-4 bg-white border-b border-[#E5DED0] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#0E7A4F]" />
            <h3 className="font-extrabold text-[#14231C] text-sm">Order Goods</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#4A5A52] hover:text-[#14231C] rounded-lg"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isSubmitted ? (
          <div className="p-8 text-center space-y-3 bg-white">
            <div className="w-12 h-12 bg-emerald-100 text-[#0E7A4F] rounded-full flex items-center justify-center mx-auto">
              <CheckCircle className="w-6 h-6" />
            </div>
            <h4 className="text-base font-extrabold text-[#14231C]">Order Dispatched to Seller!</h4>
            <p className="text-xs text-[#4A5A52]">
              {business.brandName} received your order. Track real-time progress in your Bookings & Orders tab.
            </p>
          </div>
        ) : (
          <form onSubmit={handleOrderSubmit} className="p-5 space-y-4">
            {/* Product Summary */}
            <div className="p-4 bg-white rounded-2xl border border-[#E5DED0] space-y-1">
              <span className="text-[10px] uppercase font-bold text-[#4A5A52] tracking-wider">
                {product.category} · In Stock ({product.stock})
              </span>
              <h4 className="text-base font-black text-[#14231C]">{product.name}</h4>
              <p className="text-xs text-[#4A5A52]">Sold by {business.brandName}</p>
              <div className="text-base font-black text-[#0E7A4F] pt-1">
                {formatNaira(unitPriceNaira)}
              </div>
            </div>

            {/* Quantity Selector */}
            <div className="flex items-center justify-between bg-white p-3.5 rounded-2xl border border-[#E5DED0]">
              <span className="text-xs font-bold text-[#14231C]">Quantity</span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-8 h-8 rounded-xl bg-[#F6F1E7] border border-[#E5DED0] flex items-center justify-center text-[#14231C] font-bold"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="text-sm font-extrabold text-[#14231C] min-w-[20px] text-center">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                  className="w-8 h-8 rounded-xl bg-[#F6F1E7] border border-[#E5DED0] flex items-center justify-center text-[#14231C] font-bold"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Fulfilment Toggle: Pickup vs Delivery */}
            <div className="space-y-1.5">
              <span className="text-xs font-bold text-[#14231C]">Fulfilment Method</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFulfilment('delivery')}
                  className={`p-3 rounded-2xl border flex flex-col items-center gap-1 transition-all ${
                    fulfilment === 'delivery'
                      ? 'bg-white border-[#0E7A4F] text-[#0E7A4F] shadow-xs ring-1 ring-[#0E7A4F]'
                      : 'bg-white/60 border-[#E5DED0] text-[#4A5A52]'
                  }`}
                >
                  <Truck className="w-4 h-4" />
                  <span className="text-xs font-extrabold">Delivery to Door</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFulfilment('pickup')}
                  className={`p-3 rounded-2xl border flex flex-col items-center gap-1 transition-all ${
                    fulfilment === 'pickup'
                      ? 'bg-white border-[#0E7A4F] text-[#0E7A4F] shadow-xs ring-1 ring-[#0E7A4F]'
                      : 'bg-white/60 border-[#E5DED0] text-[#4A5A52]'
                  }`}
                >
                  <Store className="w-4 h-4" />
                  <span className="text-xs font-extrabold">Pickup at Shop</span>
                </button>
              </div>
            </div>

            {/* Delivery Address Input if Delivery chosen */}
            {fulfilment === 'delivery' && (
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#14231C] flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#0E7A4F]" />
                  <span>Delivery Address in Ikorodu</span>
                </label>
                <input
                  type="text"
                  required
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E5DED0] text-xs font-medium text-[#14231C] focus:outline-none focus:ring-2 focus:ring-[#0E7A4F]"
                  placeholder="Street, landmark, or compound"
                />
              </div>
            )}

            {/* Auto-close notice */}
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-white text-[11px] text-[#4A5A52] border border-[#E5DED0]">
              <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>Orders auto-close 48 hours after seller marks "On the way" if unconfirmed.</span>
            </div>

            {/* Total and Submit */}
            <div className="pt-2 flex items-center justify-between">
              <div>
                <span className="text-xs text-[#4A5A52] block">Total Amount:</span>
                <span className="text-lg font-black text-[#0E7A4F]">
                  {formatNaira(totalPriceNaira)}
                </span>
              </div>
              <button
                type="submit"
                className="py-3 px-6 rounded-2xl bg-[#0E7A4F] text-white font-extrabold text-sm shadow-md hover:bg-[#0A5E3C] transition-all"
              >
                Confirm Order
              </button>
            </div>
          </form>
        )}

      </div>
    </div>
  );
};
