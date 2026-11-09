import React, { useState } from 'react';
import { Button } from '../../shared/ui/Button';
import { 
  Mic, 
  ShieldCheck, 
  BadgeCheck, 
  MapPin, 
  ChevronRight, 
  Check, 
  Store 
} from 'lucide-react';

interface OnboardingModalProps {
  isOpen: boolean;
  onComplete: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  isOpen,
  onComplete,
}) => {
  const [currentSlide, setCurrentSlide] = useState(0);

  if (!isOpen) return null;

  const slides = [
    {
      icon: <Mic className="w-10 h-10 text-[#0E7A4F]" />,
      title: 'Speak in Pidgin or English',
      description:
        'Just tap the microphone and talk naturally. Tell us what you need in Ikorodu: "I need fresh bitter leaf" or "plumber to fix burst pipe".',
      badge: 'Push-To-Talk Voice',
    },
    {
      icon: <ShieldCheck className="w-10 h-10 text-[#0E7A4F]" />,
      title: 'Verified Ikorodu Neighbors Only',
      description:
        'To protect our neighborhood, artisans must complete 5 jobs with at least a 4.0 rating and zero reports to earn the verified badge.',
      badge: '5 Jobs · 4.0+ Rating · 0 Reports',
    },
    {
      icon: <BadgeCheck className="w-10 h-10 text-[#F2994A]" />,
      title: 'Quotes Agreed Before Work Begins',
      description:
        'No price surprises or dispute after work. You and the artisan agree on a clear quote inside the app before dispatch.',
      badge: 'Transparent Pricing',
    },
    {
      icon: <MapPin className="w-10 h-10 text-[#0E7A4F]" />,
      title: 'Interactive 3D Neighborhood Map',
      description:
        'See exact workshops, salons, chemists, and market stalls with unique building silhouettes across Ikorodu Garage, Benson, Agric, and Sabo.',
      badge: 'Ikorodu Pilot',
    },
  ];

  const handleNext = () => {
    if (currentSlide < slides.length - 1) {
      setCurrentSlide((prev) => prev + 1);
    } else {
      onComplete();
    }
  };

  const slide = slides[currentSlide];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 font-['Nunito',sans-serif]">
      <div className="bg-white rounded-3xl p-6 max-w-sm w-full border border-[#E5DED0] shadow-2xl space-y-6 text-center">
        
        {/* Top Indicator Dots */}
        <div className="flex items-center justify-center gap-1.5">
          {slides.map((_, i) => (
            <div
              key={i}
              className={`h-1.5 rounded-full transition-all ${
                i === currentSlide ? 'w-6 bg-[#0E7A4F]' : 'w-2 bg-slate-200'
              }`}
            />
          ))}
        </div>

        {/* Central Illustration / Icon */}
        <div className="w-20 h-20 rounded-3xl bg-[#E7F3EC] flex items-center justify-center mx-auto shadow-inner">
          {slide.icon}
        </div>

        {/* Text Content */}
        <div className="space-y-2">
          <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#FAF8F5] text-[#0E7A4F] border border-[#E5DED0]">
            {slide.badge}
          </span>
          <h2 className="text-lg font-black text-[#14231C]">{slide.title}</h2>
          <p className="text-xs text-[#4A5A52] leading-relaxed max-w-xs mx-auto">
            {slide.description}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 pt-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={onComplete}
            className="text-slate-400 hover:text-slate-600"
          >
            Skip Tour
          </Button>
          <Button
            fullWidth
            variant="primary"
            size="md"
            onClick={handleNext}
          >
            {currentSlide === slides.length - 1 ? 'Start Exploring' : 'Next'}
          </Button>
        </div>
      </div>
    </div>
  );
};
