import React, { useState } from 'react';
import { Booking, Order, BookingStage } from '../types';
import { formatNaira } from '../utils/rules';
import { StatusChip } from '../shared/ui/StatusChip';
import { Button } from '../shared/ui/Button';
import { Card } from '../shared/ui/Card';
import { EmptyState } from '../shared/ui/EmptyState';
import { 
  Calendar, 
  CheckCircle2, 
  Clock, 
  Package, 
  Store, 
  Star, 
  MessageSquare,
  AlertCircle
} from 'lucide-react';

interface BookingsViewProps {
  bookings: Booking[];
  orders: Order[];
  onUpdateBookingStage: (bookingId: string, stage: BookingStage) => void;
  onCancelBooking: (bookingId: string, reason: string) => void;
  onUpdateOrderStatus: (orderId: string, status: Order['status']) => void;
  onRateBusiness: (businessId: string, stars: number) => void;
  onOpenChat?: (businessId: string) => void;
}

export const BookingsView: React.FC<BookingsViewProps> = ({
  bookings,
  orders,
  onUpdateBookingStage,
  onCancelBooking,
  onUpdateOrderStatus,
  onRateBusiness,
  onOpenChat,
}) => {
  // Main tabs: Active and Past
  const [mainTab, setMainTab] = useState<'active' | 'past'>('active');
  
  // Role perspective: I booked vs I was hired
  const [rolePerspective, setRolePerspective] = useState<'customer' | 'provider'>('customer');

  // Rating modal state
  const [ratingBooking, setRatingBooking] = useState<Booking | null>(null);
  const [stars, setStars] = useState<number>(5);

  // Cancellation modal state
  const [cancellingBooking, setCancellingBooking] = useState<Booking | null>(null);
  const [cancelReason, setCancelReason] = useState<string>('Schedule conflict');

  const isBookingActive = (b: Booking) => {
    return b.stage === 'requested' || b.stage === 'quote' || b.stage === 'booked' || b.stage === 'reminded' || b.stage === 'arrived';
  };

  const isOrderActive = (o: Order) => {
    return o.status === 'pending' || o.status === 'on_the_way';
  };

  const filteredBookings = bookings.filter((b) => {
    const active = isBookingActive(b);
    return mainTab === 'active' ? active : !active;
  });

  const filteredOrders = orders.filter((o) => {
    const active = isOrderActive(o);
    return mainTab === 'active' ? active : !active;
  });

  const getProgressDotState = (stage: BookingStage, stepIndex: number) => {
    const stageMap: Record<BookingStage, number> = {
      requested: 0,
      quote: 1,
      booked: 2,
      reminded: 2,
      arrived: 2,
      completed: 3,
      rated: 3,
      cancelled: -1,
    };

    const currentStep = stageMap[stage] ?? 0;
    if (stage === 'cancelled') return 'cancelled';
    if (currentStep > stepIndex) return 'completed';
    if (currentStep === stepIndex) return 'current';
    return 'upcoming';
  };

  const getWhatHappensNext = (stage: BookingStage): string => {
    switch (stage) {
      case 'requested':
        return 'Waiting for the artisan to review availability and return a quote.';
      case 'quote':
        return 'Quote is ready. Review the price and accept to confirm your booking.';
      case 'booked':
      case 'reminded':
        return 'Appointment confirmed. Artisan will arrive at the scheduled time.';
      case 'arrived':
        return 'Artisan is on site. Once the work is done, confirm completion.';
      case 'completed':
        return 'Job completed. Rate the artisan to help build neighborhood trust.';
      case 'rated':
        return 'Thank you! Your verified rating was recorded for Ikorodu.';
      case 'cancelled':
        return 'This booking was cancelled. You can search for other artisans anytime.';
      default:
        return 'Work in progress.';
    }
  };

  const handleConfirmRating = () => {
    if (ratingBooking) {
      onRateBusiness(ratingBooking.businessId, stars);
      onUpdateBookingStage(ratingBooking.id, 'rated');
      setRatingBooking(null);
    }
  };

  const handleConfirmCancel = () => {
    if (cancellingBooking) {
      onCancelBooking(cancellingBooking.id, cancelReason);
      setCancellingBooking(null);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto p-4 space-y-5 pb-28">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-xl font-black text-[#14231C]">Bookings & Orders</h2>
          <p className="text-xs text-[#4A5A52]">Track stage progress, appointments, and goods delivery</p>
        </div>

        {/* Perspective toggle */}
        <div className="flex bg-[#FAF8F5] p-1 rounded-xl border border-[#E5DED0] self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setRolePerspective('customer')}
            className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
              rolePerspective === 'customer'
                ? 'bg-[#0E7A4F] text-white shadow-xs'
                : 'text-[#4A5A52] hover:text-[#14231C]'
            }`}
          >
            I Booked
          </button>
          <button
            type="button"
            onClick={() => setRolePerspective('provider')}
            className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
              rolePerspective === 'provider'
                ? 'bg-[#0E7A4F] text-white shadow-xs'
                : 'text-[#4A5A52] hover:text-[#14231C]'
            }`}
          >
            I Was Hired
          </button>
        </div>
      </div>

      {/* Main 2 Tabs: Active vs Past */}
      <div className="flex bg-white p-1 rounded-2xl border border-[#E5DED0] shadow-xs">
        <button
          type="button"
          onClick={() => setMainTab('active')}
          className={`flex-1 py-2.5 text-xs font-black rounded-xl transition-all flex items-center justify-center gap-1.5 ${
            mainTab === 'active'
              ? 'bg-[#0E7A4F] text-white shadow-xs'
              : 'text-[#4A5A52] hover:text-[#14231C]'
          }`}
        >
          <span>Active</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${mainTab === 'active' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}`}>
            {bookings.filter(isBookingActive).length + orders.filter(isOrderActive).length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMainTab('past')}
          className={`flex-1 py-2.5 text-xs font-black rounded-xl transition-all flex items-center justify-center gap-1.5 ${
            mainTab === 'past'
              ? 'bg-[#0E7A4F] text-white shadow-xs'
              : 'text-[#4A5A52] hover:text-[#14231C]'
          }`}
        >
          <span>Past</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${mainTab === 'past' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}`}>
            {bookings.filter((b) => !isBookingActive(b)).length + orders.filter((o) => !isOrderActive(o)).length}
          </span>
        </button>
      </div>

      {/* Bookings & Orders List */}
      <div className="space-y-4">
        {filteredBookings.length === 0 && filteredOrders.length === 0 && (
          <EmptyState
            icon={<Calendar className="w-6 h-6 text-[#0E7A4F]" />}
            title={mainTab === 'active' ? 'No active bookings or orders' : 'No past history yet'}
            description={
              mainTab === 'active'
                ? 'Explore the Ikorodu neighborhood map or use voice to find trusted artisans and shop orders.'
                : 'Completed bookings, ratings, and delivered orders will appear here.'
            }
          />
        )}

        {/* 1. Bookings Cards */}
        {filteredBookings.map((booking) => {
          return (
            <Card key={booking.id} className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <Store className="w-3.5 h-3.5 text-[#0E7A4F]" />
                    <h3 className="text-sm font-black text-[#14231C]">
                      {rolePerspective === 'customer' ? booking.businessName : booking.customerName}
                    </h3>
                  </div>
                  <p className="text-xs font-bold text-[#4A5A52]">{booking.serviceName}</p>
                  <p className="text-[11px] text-[#4A5A52] flex items-center gap-1">
                    <Clock className="w-3 h-3 text-[#4A5A52]" />
                    <span>{booking.scheduledAt}</span>
                    {booking.quoteAmountNaira && (
                      <span className="font-extrabold text-[#0E7A4F] ml-1">
                        · {formatNaira(booking.quoteAmountNaira)}
                      </span>
                    )}
                  </p>
                </div>

                <StatusChip status={booking.stage} />
              </div>

              {/* 4-Dot Progress Bar */}
              {booking.stage !== 'cancelled' && (
                <div className="py-2 px-1">
                  <div className="flex items-center justify-between relative">
                    <div className="absolute left-3 right-3 top-2.5 h-0.5 bg-[#E5DED0] -z-0" />
                    
                    {[
                      { label: 'Asked', index: 0 },
                      { label: 'Quote', index: 1 },
                      { label: 'Booked', index: 2 },
                      { label: 'Done', index: 3 },
                    ].map((step) => {
                      const state = getProgressDotState(booking.stage, step.index);
                      let dotColor = 'bg-white border-2 border-slate-300 text-slate-400';
                      if (state === 'completed') {
                        dotColor = 'bg-[#0E7A4F] border-2 border-[#0E7A4F] text-white';
                      } else if (state === 'current') {
                        dotColor = 'bg-white border-2 border-[#0E7A4F] ring-4 ring-[#0E7A4F]/20 text-[#0E7A4F]';
                      }

                      return (
                        <div key={step.label} className="flex flex-col items-center gap-1 z-10">
                          <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${dotColor}`}>
                            {state === 'completed' ? '✓' : step.index + 1}
                          </div>
                          <span className={`text-[10px] font-extrabold ${state === 'current' ? 'text-[#0E7A4F]' : 'text-[#4A5A52]'}`}>
                            {step.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* "What happens next" One-Liner */}
              <div className="p-2.5 bg-[#FAF8F5] rounded-xl border border-[#E5DED0] text-xs flex items-center gap-2">
                <AlertCircle className="w-3.5 h-3.5 text-[#0E7A4F] shrink-0" />
                <span className="text-[#14231C] font-semibold">
                  <strong>Next step:</strong> {getWhatHappensNext(booking.stage)}
                </span>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-1 border-t border-[#E5DED0]">
                {booking.stage === 'requested' && (
                  <>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setCancellingBooking(booking)}
                    >
                      Cancel Request
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => onUpdateBookingStage(booking.id, 'quote')}
                    >
                      Simulate Quote Ready
                    </Button>
                  </>
                )}

                {booking.stage === 'quote' && (
                  <>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setCancellingBooking(booking)}
                    >
                      Decline
                    </Button>
                    <Button
                      variant="accent"
                      size="sm"
                      onClick={() => onUpdateBookingStage(booking.id, 'booked')}
                    >
                      Accept Quote ({formatNaira(booking.quoteAmountNaira || 3500)})
                    </Button>
                  </>
                )}

                {booking.stage === 'booked' && (
                  <>
                    {onOpenChat && (
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<MessageSquare className="w-3.5 h-3.5" />}
                        onClick={() => onOpenChat(booking.businessId)}
                      >
                        Message
                      </Button>
                    )}
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => onUpdateBookingStage(booking.id, 'completed')}
                    >
                      Mark as Done
                    </Button>
                  </>
                )}

                {booking.stage === 'completed' && (
                  <Button
                    variant="accent"
                    size="sm"
                    icon={<Star className="w-3.5 h-3.5" />}
                    onClick={() => {
                      setRatingBooking(booking);
                      setStars(5);
                    }}
                  >
                    Rate Artisan
                  </Button>
                )}

                {booking.stage === 'rated' && (
                  <span className="text-xs font-bold text-[#0E7A4F] flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Verified Rating Submitted</span>
                  </span>
                )}

                {booking.stage === 'cancelled' && (
                  <span className="text-xs text-[#D9381E] font-bold">
                    Cancelled: {booking.cancelReason || 'Schedule conflict'}
                  </span>
                )}
              </div>
            </Card>
          );
        })}

        {/* 2. Goods Orders Cards */}
        {filteredOrders.map((order) => {
          return (
            <Card key={order.id} className="space-y-3 border-l-4 border-l-[#F2994A]">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5 text-[#F2994A]" />
                    <h3 className="text-sm font-black text-[#14231C]">{order.businessName}</h3>
                  </div>
                  <p className="text-xs font-semibold text-[#4A5A52]">
                    Order #{order.id} · {order.items.length} item{order.items.length > 1 ? 's' : ''} ({formatNaira(order.totalNaira)})
                  </p>
                  <p className="text-[11px] text-[#4A5A52]">Destination: {order.deliveryAddress || 'Pick up at store'}</p>
                </div>

                <StatusChip status={order.status === 'on_the_way' ? 'on_the_way' : order.status === 'delivered' ? 'done' : order.status} />
              </div>

              <div className="bg-[#FAF8F5] p-2 rounded-xl text-xs space-y-1">
                {order.items.map((item, i) => (
                  <div key={i} className="flex justify-between text-slate-700">
                    <span>{item.quantity}x {item.productName}</span>
                    <span className="font-bold">{formatNaira(item.unitPriceNaira * item.quantity)}</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1 border-t border-[#E5DED0]">
                {order.status === 'pending' && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => onUpdateOrderStatus(order.id, 'on_the_way')}
                  >
                    Dispatch / On The Way
                  </Button>
                )}
                {order.status === 'on_the_way' && (
                  <Button
                    variant="accent"
                    size="sm"
                    onClick={() => onUpdateOrderStatus(order.id, 'delivered')}
                  >
                    Confirm Delivery
                  </Button>
                )}
                {order.status === 'delivered' && (
                  <span className="text-xs font-bold text-[#0E7A4F] flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Delivered Successfully</span>
                  </span>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* RATING MODAL */}
      {ratingBooking && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-xl border border-[#E5DED0]">
            <h3 className="text-base font-black text-[#14231C]">Rate Your Experience</h3>
            <p className="text-xs text-[#4A5A52]">
              How was your service with <strong>{ratingBooking.businessName}</strong>? Verified ratings help keep Ikorodu neighborhood safe and honest.
            </p>

            <div className="flex items-center justify-center gap-2 py-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setStars(star)}
                  className="p-1 focus:outline-none transition-transform hover:scale-110"
                >
                  <Star
                    className={`w-8 h-8 ${
                      star <= stars ? 'text-[#F2994A] fill-[#F2994A]' : 'text-slate-200'
                    }`}
                  />
                </button>
              ))}
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                fullWidth
                variant="primary"
                onClick={handleConfirmRating}
              >
                Submit {stars} Stars
              </Button>
              <Button
                variant="secondary"
                onClick={() => setRatingBooking(null)}
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* CANCELLATION MODAL */}
      {cancellingBooking && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-xl border border-[#E5DED0]">
            <h3 className="text-base font-black text-[#14231C]">Cancel Booking?</h3>
            <p className="text-xs text-[#4A5A52]">
              Please give a brief reason for cancelling with {cancellingBooking.businessName}:
            </p>

            <select
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="w-full p-2.5 bg-[#FAF8F5] border border-[#E5DED0] rounded-xl text-xs font-bold text-[#14231C]"
            >
              <option value="Schedule conflict">Schedule conflict</option>
              <option value="Found another solution">Found another solution</option>
              <option value="Emergency arose">Emergency arose</option>
              <option value="Price renegotiation needed">Price renegotiation needed</option>
            </select>

            <div className="flex gap-2 pt-2">
              <Button
                fullWidth
                variant="danger"
                onClick={handleConfirmCancel}
              >
                Confirm Cancellation
              </Button>
              <Button
                variant="secondary"
                onClick={() => setCancellingBooking(null)}
              >
                Keep Booking
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
