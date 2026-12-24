'use client'

import React, { useState, useEffect, useMemo } from 'react'
import api from '@/lib/api'
import toast from 'react-hot-toast'
import {
   AlertCircle,
   CheckCircle2,
   AlertTriangle,
   XCircle,
   HelpCircle,
   ArrowRight,
   TrendingUp,
   Minus,
   Info,
   X,
} from 'lucide-react'

interface InflowStep {
   from: number
   to: number
   diff: number
   at?: string | null
   fileName?: string | null
}

interface FactOutputHint {
   status: 'PRODUCED' | 'NO_INFLOW' | 'NO_DATA'
   startStockKg: number
   currentStockKg: number
   hasPrevStock: boolean
   totalInflowKg: number
   totalOutflowKg: number
   netDeltaKg: number
   prevWeekNumber?: number | null
   historyPointsCount: number
   inflowSteps?: InflowStep[]
}

interface PlannedItem {
   id: string
   productName: string
   category?: string | null
   stockKg?: number
   isNew?: boolean
   newExpiresAt?: string | null
   factOutput?: FactOutputHint | null
}

function formatKg(value: number): string {
   const rounded = Math.round((Number(value) || 0) * 10) / 10
   return rounded.toLocaleString('ru-RU', { maximumFractionDigits: 1 })
}

function formatInflowTooltip(fact: FactOutputHint): string {
   const lines: string[] = []
   if (fact.hasPrevStock && fact.prevWeekNumber) {
      lines.push(`Начало (конец нед. №${fact.prevWeekNumber}): ${formatKg(fact.startStockKg)} кг`)
   } else {
      lines.push(`Начало периода: ${formatKg(fact.startStockKg)} кг`)
   }
   lines.push(`Конец недели: ${formatKg(fact.currentStockKg)} кг`)
   if (fact.inflowSteps && fact.inflowSteps.length > 0) {
      lines.push('Зафиксированные приходы по 1С:')
      for (const step of fact.inflowSteps) {
         const dateLabel = step.at
            ? new Date(step.at).toLocaleDateString('ru-RU', {
                 day: '2-digit',
                 month: '2-digit',
              })
            : ''
         const filePart = step.fileName ? ` (${step.fileName})` : ''
         lines.push(
            `• ${dateLabel ? `${dateLabel}: ` : ''}${formatKg(step.from)} → ${formatKg(step.to)} кг (+${formatKg(step.diff)} кг)${filePart}`
         )
      }
   }
   if (fact.totalOutflowKg > 0.1) {
      lines.push(`Расход / продажи за неделю: −${formatKg(fact.totalOutflowKg)} кг`)
   }
   return lines.join('\n')
}

interface ReviewModalProps {
   reviewWeek: {
      id: string
      weekNumber: number
      year: number
      plannedItems: PlannedItem[]
   }
   onReviewConfirmed: () => void
   onClose?: () => void
}

export default function ReviewModal({
   reviewWeek,
   onReviewConfirmed,
   onClose,
}: ReviewModalProps) {
   const items = useMemo(
      () =>
         [...(reviewWeek.plannedItems || [])].sort((a, b) =>
            (a.productName || '').localeCompare(b.productName || '', 'ru', {
               sensitivity: 'base',
            })
         ),
      [reviewWeek.plannedItems]
   )

   const factSummary = useMemo(() => {
      let hasAnyFact = false
      let produced = 0
      let noInflow = 0
      let noData = 0
      for (const it of items) {
         if (!it.factOutput) continue
         hasAnyFact = true
         if (it.factOutput.status === 'PRODUCED') produced++
         else if (it.factOutput.status === 'NO_INFLOW') noInflow++
         else noData++
      }
      return { hasAnyFact, produced, noInflow, noData }
   }, [items])

   // Закрытие по Escape
   useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
         if (e.key === 'Escape' && onClose) {
            onClose()
         }
      }
      window.addEventListener('keydown', handleKeyDown)
      return () => window.removeEventListener('keydown', handleKeyDown)
   }, [onClose])

   // Состояние результатов по каждому ID: { [id]: { status: string, comment: string } }
   const [outcomes, setOutcomes] = useState<
      Record<string, { status: string; comment: string }>
   >({})
   const [isSubmitting, setIsSubmitting] = useState(false)

   const handleSetStatus = (id: string, status: string) => {
      setOutcomes((prev) => ({
         ...prev,
         [id]: {
            status,
            comment: prev[id]?.comment || '',
         },
      }))
   }

   const handleSetComment = (id: string, comment: string) => {
      setOutcomes((prev) => ({
         ...prev,
         [id]: {
            status: prev[id]?.status || 'OTHER',
            comment,
         },
      }))
   }

   // Проверяем, сколько позиций уже заполнено
   const filledCount = items.filter((it) => {
      const out = outcomes[it.id]
      if (!out || !out.status) return false
      if (out.status === 'OTHER' && !out.comment.trim()) return false
      return true
   }).length

   const isAllFilled = filledCount === items.length && items.length > 0

   const handleSubmit = async () => {
      if (!isAllFilled) {
         toast.error(
            'Пожалуйста, укажите результат по всем запланированным позициям!'
         )
         return
      }

      try {
         setIsSubmitting(true)
         const payload = {
            weekId: reviewWeek.id,
            items: items.map((it) => ({
               id: it.id,
               resultStatus: outcomes[it.id].status,
               reasonComment: outcomes[it.id].comment,
            })),
         }

         const res = await api.post('/api/weeks/review', payload)
         toast.success(res.data.message || 'Итоги недели успешно сохранены!')
         onReviewConfirmed()
      } catch (err: any) {
         toast.error(err.response?.data?.error || 'Ошибка сохранения итогов')
      } finally {
         setIsSubmitting(false)
      }
   }

   return (
      <div
         className='fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-6'
         onClick={(e) => {
            if (e.target === e.currentTarget && onClose) {
               onClose()
            }
         }}
      >
         <div className='bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200'>
            {/* Шапка модалки */}
            <div className='p-6 bg-gradient-to-r from-amber-500 via-amber-600 to-orange-600 text-white flex-shrink-0'>
               <div className='flex items-start justify-between gap-3'>
                  <div className='flex items-center gap-3'>
                     <div className='w-12 h-12 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center text-white text-2xl shadow-inner shrink-0'>
                        ⚠️
                     </div>
                     <div>
                        <span className='text-xs uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-white/20 text-white inline-block mb-1'>
                           Контроль цеха • Понедельник
                        </span>
                        <h2 className='text-xl sm:text-2xl font-black tracking-tight'>
                           Давайте подведем итоги прошедшей недели!
                        </h2>
                        <p className='text-amber-100 text-xs sm:text-sm mt-0.5'>
                           Неделя №{reviewWeek.weekNumber} ({reviewWeek.year} год).
                           Укажите факт по каждой запланированной позиции, чтобы
                           открыть новую неделю.
                        </p>
                     </div>
                  </div>

                  {onClose && (
                     <button
                        type='button'
                        onClick={onClose}
                        className='p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition shrink-0 cursor-pointer'
                        title='Закрыть окно (можно заполнить позже)'
                     >
                        <X className='w-5 h-5' />
                     </button>
                  )}
               </div>

               {/* Прогресс-бар заполнения */}
               <div className='mt-4 pt-3 border-t border-white/20 flex items-center justify-between text-xs font-semibold'>
                  <span>
                     Заполнено: {filledCount} из {items.length} позиций
                  </span>
                  <span>
                     {Math.round((filledCount / (items.length || 1)) * 100)}%
                  </span>
               </div>
               <div className='w-full bg-white/20 h-2 rounded-full mt-1.5 overflow-hidden'>
                  <div
                     className='bg-white h-full transition-all duration-300 rounded-full'
                     style={{
                        width: `${(filledCount / (items.length || 1)) * 100}%`,
                     }}
                  ></div>
               </div>
            </div>

            {/* Краткая подсказка по сортировке и сводке 1С */}
            <div className='px-6 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 flex-shrink-0'>
               <span className='font-medium'>
                  Отсортировано по алфавиту (А–Я)
               </span>
               {factSummary.hasAnyFact && (
                  <div className='flex flex-wrap items-center gap-2 font-semibold'>
                     {factSummary.produced > 0 && (
                        <span className='px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200'>
                           По 1С вышло: {factSummary.produced} из {items.length}
                        </span>
                     )}
                     {factSummary.noInflow > 0 && (
                        <span className='px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200'>
                           Без прихода: {factSummary.noInflow}
                        </span>
                     )}
                     {factSummary.noData === items.length && (
                        <span className='px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200'>
                           Нет данных 1С для сверки за неделю №{reviewWeek.weekNumber}
                        </span>
                     )}
                  </div>
               )}
            </div>

            {/* Список запланированных позиций */}
            <div className='p-6 overflow-y-auto flex-1 divide-y divide-slate-100 space-y-4'>
               {items.map((item, index) => {
                  const currentOutcome = outcomes[item.id] || {
                     status: '',
                     comment: '',
                  }
                  const status = currentOutcome.status
                  const fact = item.factOutput

                  return (
                     <div key={item.id} className='pt-4 first:pt-0'>
                        <div className='flex flex-col md:flex-row md:items-start justify-between gap-2 mb-2.5'>
                           <div className='flex items-start gap-2 min-w-0'>
                              <span className='text-xs font-bold text-slate-400 w-6 pt-1 shrink-0'>
                                 #{index + 1}
                              </span>
                              <div className='min-w-0'>
                                 <div className='flex flex-wrap items-center gap-x-2 gap-y-1'>
                                    <span className='font-bold text-slate-900 text-base'>
                                       {item.productName}
                                    </span>
                                    {item.category && (
                                       <span className='text-xs text-slate-500'>
                                          ({item.category})
                                       </span>
                                    )}
                                    {item.isNew && (
                                       <span
                                          title={
                                             item.newExpiresAt
                                                ? `Новинка активна до ${new Date(item.newExpiresAt).toLocaleDateString('ru-RU')}`
                                                : 'Новинка (активна 2 месяца)'
                                          }
                                          className='px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-200'
                                       >
                                          НОВИНКА
                                       </span>
                                    )}
                                 </div>

                                 {/* Подсказка по фактическому выходу из 1С за прошлую неделю */}
                                 {fact && (
                                    <div className='mt-1.5 flex flex-wrap items-center gap-1.5'>
                                       {fact.status === 'PRODUCED' ? (
                                          <span
                                             title={formatInflowTooltip(fact)}
                                             className='inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-help'
                                          >
                                             <TrendingUp className='w-3.5 h-3.5 text-emerald-600 shrink-0' />
                                             <span>
                                                По 1С вышло: +{formatKg(fact.totalInflowKg)} кг
                                             </span>
                                             <span className='font-medium text-emerald-700/90'>
                                                (было {formatKg(fact.startStockKg)} → {formatKg(fact.currentStockKg)} кг
                                                {fact.totalOutflowKg > 0.1
                                                   ? `, расход −${formatKg(fact.totalOutflowKg)} кг`
                                                   : ''}
                                                )
                                             </span>
                                          </span>
                                       ) : fact.status === 'NO_INFLOW' ? (
                                          <span
                                             title={formatInflowTooltip(fact)}
                                             className='inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 cursor-help'
                                          >
                                             <Minus className='w-3.5 h-3.5 text-amber-600 shrink-0' />
                                             <span>По 1С прихода не было</span>
                                             <span className='font-medium text-amber-700/90'>
                                                {fact.totalOutflowKg > 0.1
                                                   ? `(было ${formatKg(fact.startStockKg)} → ${formatKg(fact.currentStockKg)} кг, расход −${formatKg(fact.totalOutflowKg)} кг)`
                                                   : `(остаток: ${formatKg(fact.currentStockKg)} кг)`}
                                             </span>
                                          </span>
                                       ) : (
                                          <span
                                             title={formatInflowTooltip(fact)}
                                             className='inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200 cursor-help'
                                          >
                                             <Info className='w-3.5 h-3.5 text-slate-400 shrink-0' />
                                             <span>
                                                {fact.historyPointsCount === 1
                                                   ? `1 выгрузка 1С · остаток ${formatKg(fact.currentStockKg)} кг (не с чем сравнить)`
                                                   : `Нет выгрузок 1С для сверки (остаток: ${formatKg(fact.currentStockKg)} кг)`}
                                             </span>
                                          </span>
                                       )}
                                    </div>
                                 )}
                              </div>
                           </div>
                        </div>

                        {/* 4 кнопки выбора статуса */}
                        <div className='grid grid-cols-2 sm:grid-cols-4 gap-2'>
                           {/* Кнопка 1: Готово */}
                           <button
                              type='button'
                              onClick={() =>
                                 handleSetStatus(item.id, 'COMPLETED')
                              }
                              className={`px-3 py-2 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 ${
                                 status === 'COMPLETED'
                                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                    : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/50'
                              }`}
                           >
                              <CheckCircle2 className='w-4 h-4' />
                              <span>Готово</span>
                           </button>

                           {/* Кнопка 2: Забыли произвести */}
                           <button
                              type='button'
                              onClick={() =>
                                 handleSetStatus(item.id, 'FORGOTTEN')
                              }
                              className={`px-3 py-2 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 ${
                                 status === 'FORGOTTEN'
                                    ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                                    : 'bg-white text-slate-700 border-slate-200 hover:border-amber-400 hover:bg-amber-50/50'
                              }`}
                           >
                              <AlertTriangle className='w-4 h-4' />
                              <span>Забыли произвести</span>
                           </button>

                           {/* Кнопка 3: Не хватило сырья */}
                           <button
                              type='button'
                              onClick={() =>
                                 handleSetStatus(item.id, 'NO_RAW_MATERIAL')
                              }
                              className={`px-3 py-2 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 ${
                                 status === 'NO_RAW_MATERIAL'
                                    ? 'bg-red-600 text-white border-red-600 shadow-sm'
                                    : 'bg-white text-slate-700 border-slate-200 hover:border-red-400 hover:bg-red-50/50'
                              }`}
                           >
                              <XCircle className='w-4 h-4' />
                              <span>Не хватило сырья</span>
                           </button>

                           {/* Кнопка 4: Другая причина */}
                           <button
                              type='button'
                              onClick={() => handleSetStatus(item.id, 'OTHER')}
                              className={`px-3 py-2 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 ${
                                 status === 'OTHER'
                                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                    : 'bg-white text-slate-700 border-slate-200 hover:border-blue-400 hover:bg-blue-50/50'
                              }`}
                           >
                              <HelpCircle className='w-4 h-4' />
                              <span>Другая причина</span>
                           </button>
                        </div>

                        {/* Поле комментария, если выбрана другая причина */}
                        {status === 'OTHER' && (
                           <div className='mt-2.5'>
                              <input
                                 type='text'
                                 value={currentOutcome.comment}
                                 onChange={(e) =>
                                    handleSetComment(item.id, e.target.value)
                                 }
                                 placeholder='Укажите причину (например: поломка автоклава, брак партии)...'
                                 className='w-full px-3 py-2 text-xs border border-blue-300 rounded-lg bg-blue-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500'
                              />
                           </div>
                        )}
                     </div>
                  )
               })}
            </div>

            {/* Футер модалки */}
            <div className='p-4 sm:p-6 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 flex-shrink-0'>
               <div className='text-xs text-slate-500 text-center sm:text-left'>
                  {!isAllFilled ? (
                     <span className='text-amber-700 font-semibold flex items-center gap-1'>
                        <AlertCircle className='w-4 h-4' />
                        Осталось заполнить: {items.length - filledCount} позиций
                     </span>
                  ) : (
                     <span className='text-emerald-700 font-semibold flex items-center gap-1'>
                        <CheckCircle2 className='w-4 h-4' />
                        Все позиции заполнены! Можно закрывать неделю.
                     </span>
                  )}
               </div>

               <div className='flex items-center gap-2.5 w-full sm:w-auto'>
                  {onClose && (
                     <button
                        type='button'
                        onClick={onClose}
                        className='w-full sm:w-auto px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 transition shadow-2xs cursor-pointer'
                     >
                        Заполнить позже
                     </button>
                  )}

                  <button
                     type='button'
                     disabled={!isAllFilled || isSubmitting}
                     onClick={handleSubmit}
                     className='w-full sm:w-auto px-6 py-2.5 rounded-xl font-bold text-sm bg-gradient-to-r from-emerald-600 to-teal-600 text-white hover:from-emerald-700 hover:to-teal-700 disabled:opacity-40 disabled:cursor-not-allowed shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 transition cursor-pointer'
                  >
                     {isSubmitting ? (
                        <span>Сохранение итогов...</span>
                     ) : (
                        <>
                           <span>Подтвердить итоги недели</span>
                           <ArrowRight className='w-4 h-4' />
                        </>
                     )}
                  </button>
               </div>
            </div>
         </div>
      </div>
   )
}
