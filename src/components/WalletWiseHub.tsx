import {
  Utensils,
  ShoppingBag,
  Coffee,
  Receipt,
  Car,
  TrendingUp,
} from "lucide-react";

export function WalletWiseHub() {
  const satellites = [
    { icon: Utensils, position: "top-4 left-12" },
    { icon: ShoppingBag, position: "top-1/2 -translate-y-1/2 left-4" },
    { icon: Coffee, position: "bottom-4 left-12" },
    { icon: Receipt, position: "top-4 right-12" },
    { icon: Car, position: "top-1/2 -translate-y-1/2 right-4" },
    { icon: TrendingUp, position: "bottom-4 right-12" },
  ];

  return (
    <div className="flex items-center justify-center">
      <div className="relative w-95 h-65 flex items-center justify-center">
        <div className="z-10  px-8 py-10 flex flex-col items-center">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-white mb-4 shadow-md">
            <img src="icon.png" alt="Icon Wallet Wise" className="h-8 w-8" />
          </div>
          <h2 className="text-lg font-bold text-primary mb-1.5">Wallet Wise</h2>
        </div>

        {/* 6 Ikon Satelit di Sekelilingnya */}
        {satellites.map((item, index) => {
          const IconComponent = item.icon;
          return (
            <div
              key={index}
              className={`absolute ${item.position} w-14 h-14 bg-[#007a64] rounded-2xl flex items-center justify-center text-white shadow-lg hover:scale-110 transition-transform cursor-pointer`}
            >
              <IconComponent size={22} strokeWidth={2} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
