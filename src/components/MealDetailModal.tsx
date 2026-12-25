import { useState } from 'react';
import { X, Trash2, Edit3, Plus, Flame, Clock } from 'lucide-react';
import type { MealItem, MealCategory } from '../types';
import { TRANSLATIONS, type EffectiveLanguage } from '../services/settings';

interface MealDetailModalProps {
  category: MealCategory;
  items: MealItem[];
  onClose: () => void;
  onEditItem: (item: MealItem) => void;
  onDeleteItem: (item: MealItem) => void;
  onAddNewToCategory: (category: MealCategory) => void;
  effectiveLanguage?: EffectiveLanguage;
  isRTL?: boolean;
}

export function MealDetailModal({
  category,
  items,
  onClose,
  onEditItem,
  onDeleteItem,
  onAddNewToCategory,
  effectiveLanguage = 'ar',
  isRTL = true,
}: MealDetailModalProps) {
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);

  const t = TRANSLATIONS[effectiveLanguage] || TRANSLATIONS.ar;

  const categoryTotalCalories = Math.round(items.reduce((sum, item) => sum + (item.calories || 0), 0));
  const categoryTotalProtein =
    Math.round(items.reduce((sum, item) => sum + (item.nutrients?.protein || 0), 0) * 10) / 10;
  const categoryTotalCarbs =
    Math.round(items.reduce((sum, item) => sum + (item.nutrients?.carbs || 0), 0) * 10) / 10;
  const categoryTotalFat =
    Math.round(items.reduce((sum, item) => sum + (item.nutrients?.fat || 0), 0) * 10) / 10;
  const hasMacros = categoryTotalProtein > 0 || categoryTotalCarbs > 0 || categoryTotalFat > 0;

  const categoryTitle =
    category === 'breakfast'
      ? t.breakfast
      : category === 'lunch'
      ? t.lunch
      : category === 'dinner'
      ? t.dinner
      : t.snack;

  return (
    <div
      id="meal-detail-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        id="meal-detail-modal-container"
        className="w-full max-w-md max-h-[86vh] bg-[#f7faf2] dark:bg-gradient-to-b dark:from-[#1e2e15] dark:to-[#101a0a] rounded-[28px] overflow-hidden shadow-2xl border border-[#c7d7b3] dark:border-[#3d5328] flex flex-col text-[#17250e] dark:text-[#f2f6eb]"
        onClick={(e) => e.stopPropagation()}
        dir={isRTL ? 'rtl' : 'ltr'}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-[#d8e4c7] dark:border-[#2e401f] bg-[#eff5e6]/80 dark:bg-[#172410]/90 shrink-0 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-[13px] bg-[#e6f2cf] dark:bg-[#223516] border border-[#c0d59d] dark:border-[#415c29] flex items-center justify-center">
                <Flame className="w-5 h-5 text-[#5b9b13] dark:text-[#b4ee62]" />
              </div>
              <div>
                <h3 className="font-bold text-base text-[#17250e] dark:text-[#f4f7ef]">{categoryTitle}</h3>
                <p className="text-xs text-[#4b8511] dark:text-[#bef264] font-mono font-bold">
                  {t.categoryTotal}: {(categoryTotalCalories || 0).toLocaleString('en-US')} {t.calories}
                </p>
              </div>
            </div>
            <button
              id="btn-close-meal-detail"
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full flex items-center justify-center bg-white/80 dark:bg-[#192613] border border-[#c7d7b3] dark:border-[#3c5128] text-[#5d6e4e] dark:text-[#cdd6c1] hover:text-[#17250e] dark:hover:text-white transition cursor-pointer"
              title={t.close}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {hasMacros && (
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#d8e4c7] dark:border-[#2e401f] text-center">
              <div className="py-1.5 px-2 rounded-[14px] bg-white dark:bg-[#172310] border border-[#c9d7b5] dark:border-[#324324]">
                <span className="block text-[10px] text-[#558c16] dark:text-[#a8e84e] font-bold">{t.protein}</span>
                <span className="text-xs font-extrabold text-[#17250e] dark:text-[#f2f6eb] font-mono">{categoryTotalProtein}g</span>
              </div>
              <div className="py-1.5 px-2 rounded-[14px] bg-white dark:bg-[#172310] border border-[#c9d7b5] dark:border-[#324324]">
                <span className="block text-[10px] text-[#9b7a12] dark:text-[#f3c64f] font-bold">{t.carbs}</span>
                <span className="text-xs font-extrabold text-[#17250e] dark:text-[#f2f6eb] font-mono">{categoryTotalCarbs}g</span>
              </div>
              <div className="py-1.5 px-2 rounded-[14px] bg-white dark:bg-[#172310] border border-[#c9d7b5] dark:border-[#324324]">
                <span className="block text-[10px] text-[#b45b18] dark:text-[#ec8f4e] font-bold">{t.fat}</span>
                <span className="text-xs font-extrabold text-[#17250e] dark:text-[#f2f6eb] font-mono">{categoryTotalFat}g</span>
              </div>
            </div>
          )}
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
          {items.length === 0 ? (
            <div className="py-12 text-center space-y-4">
              <p className="text-sm font-medium text-[#5d6e4e] dark:text-[#a8b59b]">{t.noMealLoggedInCategoryToday}</p>
              <button
                id="btn-add-to-empty-category"
                type="button"
                onClick={() => onAddNewToCategory(category)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-gradient-to-b from-[#d8f374] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e]/85 text-xs font-extrabold shadow-sm hover:brightness-105 transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{t.addMealNow}</span>
              </button>
            </div>
          ) : (
            items.map((item, index) => (
              <div
                key={item.id || index}
                className="p-4 rounded-[22px] bg-white dark:bg-[#182411]/90 border border-[#c9d7b5] dark:border-[#354924] space-y-3 shadow-[0_6px_18px_rgba(32,52,18,0.04)]"
              >
                {/* Item Header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#e6f2cf] dark:bg-[#243817] border border-[#bfd59a] dark:border-[#415c29] text-xs font-bold text-[#457b10] dark:text-[#bef264] font-mono">
                      {Math.round(item.calories || 0).toLocaleString('en-US')} {t.calories}
                    </span>
                    {item.timestamp && (
                      <span className="text-[11px] text-[#667757] dark:text-[#96a388] flex items-center gap-1 font-mono">
                        <Clock className="w-3 h-3" />
                        {new Date(item.timestamp).toLocaleTimeString('en-US', {
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      id={`btn-edit-item-${item.id}`}
                      type="button"
                      onClick={() => onEditItem(item)}
                      className="p-1.5 rounded-full text-[#5d6e4e] dark:text-[#cdd6c1] hover:text-[#17250e] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
                      title={t.editMeal}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      id={`btn-delete-item-${item.id}`}
                      type="button"
                      onClick={() => onDeleteItem(item)}
                      className="p-1.5 rounded-full text-red-600 dark:text-red-400 hover:bg-red-500/10 transition cursor-pointer"
                      title={t.deleteMeal}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {item.images && item.images.length > 0 && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {item.images.map((img, i) => (
                      <img
                        key={i}
                        src={img}
                        alt={categoryTitle}
                        onClick={() => setSelectedPhoto(img)}
                        className="w-16 h-16 rounded-2xl object-cover border border-[#c7d7b3] dark:border-[#3c5128] cursor-pointer hover:opacity-90 transition shrink-0"
                      />
                    ))}
                  </div>
                )}

                {item.notes && (
                  <div className="text-xs text-[#17250e] dark:text-[#f2f6eb] bg-[#f4f8ee] dark:bg-[#131e0d] p-3 rounded-[14px] border border-[#d8e4c7] dark:border-[#2e401f] leading-relaxed">
                    <span className="font-bold block text-[10px] text-[#558c16] dark:text-[#a8e84e] mb-1">
                      {t.notes}:
                    </span>
                    {item.notes}
                  </div>
                )}

                {item.summary && (
                  <p className="text-xs text-[#4f6140] dark:text-[#cbd6be] leading-relaxed bg-[#f4f8ee] dark:bg-[#131e0d]/80 p-3 rounded-[14px] border border-[#d8e4c7] dark:border-[#2e401f]">
                    {item.summary}
                  </p>
                )}

                {item.dishes && item.dishes.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-[#d8e4c7] dark:border-[#2e401f]">
                    {item.dishes.map((dish, dIdx) => (
                      <div
                        key={dIdx}
                        className="flex items-start justify-between text-xs text-[#17250e] dark:text-[#eef3e6] gap-2"
                      >
                        <span>
                          • {dish.name} {dish.portion ? `(${dish.portion})` : ''}
                        </span>
                        <span className="font-mono font-bold text-[#4b8511] dark:text-[#b4ee62] shrink-0">
                          {Math.round(dish.calories || 0).toLocaleString('en-US')} {t.calories}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {item.nutrients &&
                  (item.nutrients.protein > 0 || item.nutrients.carbs > 0 || item.nutrients.fat > 0) && (
                    <div className="flex items-center justify-between pt-2 border-t border-[#d8e4c7] dark:border-[#2e401f] text-[11px] text-[#5d6e4e] dark:text-[#98a48c] font-mono">
                      <span>
                        {t.protein}:{' '}
                        <strong className="text-[#17250e] dark:text-[#a8e84e]">
                          {Math.round((item.nutrients.protein || 0) * 10) / 10}g
                        </strong>
                      </span>
                      <span>
                        {t.carbs}:{' '}
                        <strong className="text-[#17250e] dark:text-[#f3c64f]">
                          {Math.round((item.nutrients.carbs || 0) * 10) / 10}g
                        </strong>
                      </span>
                      <span>
                        {t.fat}:{' '}
                        <strong className="text-[#17250e] dark:text-[#ec8f4e]">
                          {Math.round((item.nutrients.fat || 0) * 10) / 10}g
                        </strong>
                      </span>
                    </div>
                  )}
              </div>
            ))
          )}
        </div>

        {/* Modal Footer */}
        {items.length > 0 && (
          <div className="p-4 border-t border-[#d8e4c7] dark:border-[#2e401f] bg-[#eff5e6]/80 dark:bg-[#172410]/90 shrink-0">
            <button
              id="btn-add-another-to-category"
              type="button"
              onClick={() => onAddNewToCategory(category)}
              className="w-full py-3 px-4 rounded-full bg-gradient-to-b from-[#d8f374] via-[#c7eb5d] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e]/85 text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm hover:brightness-105 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>
                {t.addAnotherToCategory} ({categoryTitle})
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Photo Lightbox */}
      {selectedPhoto && (
        <div
          id="photo-lightbox"
          className="fixed inset-0 z-60 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setSelectedPhoto(null)}
        >
          <img
            src={selectedPhoto}
            alt={t.zoomPhoto}
            className="max-w-full max-h-[85vh] rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
