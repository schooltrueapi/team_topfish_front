'use client'

import React, { useState, useEffect, useRef, useMemo } from 'react'
import toast from 'react-hot-toast'
import api from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import {
   Tag,
   Printer,
   Plus,
   Trash2,
   Check,
   Sliders,
   Eye,
   RefreshCw,
   Upload,
   Type,
   Maximize2,
   Move,
   Scale,
   MousePointerClick,
   RotateCcw,
   FileText,
   Sun,
   Hash,
   FileSpreadsheet,
   Search,
   RotateCw,
   Sparkles,
   X,
} from 'lucide-react'

export interface PriceTagItem {
   id: string
   title: string
   description: string
   weight: string
   price: string
   currency: string
   processingType: 'XK' | 'GK' | 'SS' | 'VYAL' | 'CUSTOM'
   customProcessingText?: string
   customColorStart?: string
   customColorEnd?: string
   textureMode:
      | 'auto'
      | 'solid_blue'
      | 'xk'
      | 'gk'
      | 'ss'
      | 'vyal'
      | 'solid'
      | 'custom'
   customTextureUrl?: string
   isItalic: boolean
   underlineDescription: boolean
   showLogo: boolean
   productCode?: string // Код товара (PLU для весов, например: 1154, печатается крупно на обороте)
   // Индивидуальные размеры и смещения блоков (как в графическом редакторе)
   titleFontSize: number // 0 for auto (px на холсте 1024x614)
   titleOffsetY?: number // смещение заголовка по вертикали (px, -80..80)
   titleOffsetX?: number // смещение заголовка по горизонтали (px, -150..150)
   priceFontSize: number // 0 for auto (px на холсте 1024x614)
   priceOffsetY?: number // смещение цены по вертикали (px, -100..100)
   priceOffsetX?: number // смещение цены по горизонтали (px, -150..150)
   weightFontSize?: number // размер шрифта веса (px, 16..44, 0 for auto)
   weightOffsetY?: number // смещение веса по вертикали (px, -50..50)
   weightOffsetX?: number // смещение веса по горизонтали (px, -50..50)
   weightBrightness?: number // яркость/контрастность веса (20..100%, по умолчанию 90)
   badgeScale?: number // масштаб шильдика обработки (70..140%, default 100)
   logoScale?: number // масштаб логотипа (50..150%, default 100)
   // Акционная цена и смайл-акценты
   isPromo?: boolean // Акционный ценник (красная новая цена + зачёркнутая старая + стрелка вниз)
   promoPrice?: string // Новая акционная цена (например: 2499), а tag.price становится зачёркнутой старой
   oldPrice?: string // Устаревшее поле старой цены (для обратной совместимости)
   emoji?: string // Необязательный смайл (🔥, ⚡, 💥, ⭐, 👑, 🐟 и т.д.)
   emojiPosition?: 'price' | 'title' // Где показывать смайл: возле цены или в названии
}

export const PROMO_CORAL_COLOR = '#FF4E3A'
export const PROMO_OLD_PRICE_COLOR = '#E2E8F0'

export const TOPFISH_EMOJIS: { icon: string; label: string }[] = [
   { icon: '🔥', label: 'Огонь / Хит' },
   { icon: '⚡', label: 'Молния / Шок-цена' },
   { icon: '💥', label: 'Скидка / Бомба' },
   { icon: '⭐', label: 'Топ выбор' },
   { icon: '👑', label: 'Премиум' },
   { icon: '🐟', label: 'Рыбка' },
   { icon: '❤️', label: 'Любимое' },
   { icon: '👍', label: 'Советуем' },
   { icon: '🆕', label: 'Новинка' },
   { icon: '❄️', label: 'Свежак / Х/К' },
]

export interface BatchPriceTagItem extends PriceTagItem {
   rowNumber?: number
   rawName: string
   rawPrice: number
   packGrams?: number | null
   priceAuto: string
   priceDiv10: string
   priceRaw: string
   priceManuallyEdited?: boolean
   approved: boolean
}

export type PriceConversionMode = 'auto' | 'div10' | 'raw'

function computeBatchDisplayPrice(
   rawPrice: number,
   priceAuto: string,
   priceDiv10: string,
   priceRaw: string,
   mode: PriceConversionMode
): string {
   const baseStr =
      mode === 'auto' ? priceAuto : mode === 'div10' ? priceDiv10 : priceRaw
   const num = parseFloat(baseStr)
   if (!Number.isFinite(num)) return String(rawPrice || 0)
   const val = Math.round(num * 10) / 10
   return Number.isInteger(val) ? String(val) : String(val)
}

function computeBatchDisplayWeight(
   packGrams: number | null | undefined,
   mode: PriceConversionMode
): string {
   if (mode === 'div10') return '100г'
   return packGrams ? `${packGrams}г` : '100г'
}

export interface ProcessingConfig {
   code: 'XK' | 'GK' | 'SS' | 'VYAL'
   label: string
   badgeText: string
   colorStart: string
   colorEnd: string
   textureUrl: string
   description: string
}

export const PROCESSING_TYPES: Record<
   'XK' | 'GK' | 'SS' | 'VYAL',
   ProcessingConfig
> = {
   XK: {
      code: 'XK',
      label: 'Х/К (Холодное копчение)',
      badgeText: 'Х/К',
      colorStart: '#2b81b0',
      colorEnd: '#a9e1ff',
      textureUrl: '/textures/xk.jpg',
      description: 'Синий градиент и волны дыма',
   },
   GK: {
      code: 'GK',
      label: 'Г/К (Горячее копчение)',
      badgeText: 'Г/К',
      colorStart: '#b63d3d',
      colorEnd: '#e1999a',
      textureUrl: '/textures/gk.jpg',
      description: 'Красный градиент и текстура дыма',
   },
   SS: {
      code: 'SS',
      label: 'С/С (Слабосоленая)',
      badgeText: 'С/С',
      colorStart: '#35786c',
      colorEnd: '#abfcef',
      textureUrl: '/textures/ss.jpg',
      description: 'Бирюзовый градиент и чешуя',
   },
   VYAL: {
      code: 'VYAL',
      label: 'ВЯЛ (Вяленая)',
      badgeText: 'ВЯЛ',
      colorStart: '#877c31',
      colorEnd: '#ece5b7',
      textureUrl: '/textures/vyal.jpg',
      description: 'Золотисто-оливковый градиент',
   },
}

// Функция очистки веса от скобок
export const formatWeightText = (rawWeight?: string | null): string => {
   if (!rawWeight) return ''
   return rawWeight.replace(/^\(+|\)+$/g, '').trim()
}

// Золотые калиброванные параметры ценника TopFish (10x6 см, утвержденный стандарт)
export const TOPFISH_DEFAULTS = {
   titleOffsetY: -15, // верт: -15px
   titleOffsetX: -20, // горизонт: -20px
   priceOffsetY: 10, // верт: +10px
   priceOffsetX: 10, // горизонт: +10px
   weightFontSize: 32, // размер: 32px
   weightOffsetY: 45, // верт: +45px
   weightOffsetX: -15, // горизонт: -15px
   weightBrightness: 80, // яркость: 80% (высокий контраст)
   badgeScale: 110, // шильд: 110%
   logoScale: 100, // лого: 100%
}

// Вспомогательная функция расчёта относительной ширины символа в Onest Bold
export const getOnestCharWidth = (ch: string): number => {
   if (' !.,:;()[]/\\-–—'.includes(ch)) {
      if ('.,:;!|'.includes(ch)) return 0.32
      if ('()[]'.includes(ch)) return 0.38
      if ('-–—'.includes(ch)) return 0.50
      return 0.30
   }
   const upper = ch.toUpperCase()
   if ('I1ІЇJL'.includes(upper)) return 0.42
   if ('ГТЕЗЬЪFR'.includes(upper)) return 0.62
   if ('ЖМФЦШЩЫЮW'.includes(upper)) return 0.92
   return 0.74 // Стандартные широкие буквы кириллицы: А, Б, В, Д, К, Л, Н, О, П, С, У, Х, Ч, Я, цифры
}

export const measureOnestTextWidth = (text: string, fontSize: number): number => {
   let w = 0
   for (let i = 0; i < text.length; i++) {
      w += getOnestCharWidth(text[i]) * fontSize
   }
   return w
}

// Умное динамическое масштабирование названия по сетке (Grid Auto-Scaling):
// Рассчитывает идеальный кегль Onest Bold при СТРОГО 100% ЕСТЕСТВЕННЫХ пропорциях шрифта (без сужения и вытягивания),
// Интерфейс для динамического лейаута названия и цены (оптический вертикальный баланс)
export interface TitleToken {
   text: string
   prefix?: string
   suffix?: string
   isDesc: boolean
   isEmoji?: boolean
}

export interface DynamicTitleLayout {
   fontSize: number
   scaleY: number // строго 1.0 (100% натуральные пропорции шрифта без сужения)
   linesCount: number
   titleHeight: number
   dynamicTitleY: number // Y-координата для Canvas (на базовом холсте 1024x614)
   dynamicTitleTopPercent: number // Процент top для Live Preview и листа печати
   dynamicPriceY: number // Базовая Y-координата цены для Canvas
   dynamicPriceTopPercent: number // Процент top контейнера цены для Live Preview и листа печати
   lines: TitleToken[][]
}

// Умное динамическое масштабирование названия и оптический баланс карточки:
// Рассчитывает идеальный кегль Onest Bold при СТРОГО 100% ЕСТЕСТВЕННЫХ пропорциях шрифта (без искажения и сужения),
// укладывает слова в естественный поток строк (как в эталонных референсах) и гарантирует безопасный зазор до цены.
export const computeDynamicTitleLayout = (
   title: string,
   desc: string,
   titleEmoji?: string
): DynamicTitleLayout => {
   const rawTitle = (title || '').trim().toUpperCase()
   const cleanDesc = (desc || '').trim().toUpperCase()
   const cleanEmoji = (titleEmoji || '').trim()
   // Если название не заполнено, используем плейсхолдер «НАЗВАНИЕ ТОВАРА»
   const cleanTitle = rawTitle || (cleanDesc ? '' : 'НАЗВАНИЕ ТОВАРА')

   const maxW = 926 // 1024 - 34px (левый отступ) - 64px (правый безопасный отступ)
   const maxMultiLineH = 195 // Максимальная высота блока названия при многострочности

   const rawTokens: TitleToken[] = []
   cleanTitle
      .split(/\s+/)
      .filter(Boolean)
      .forEach((w) => rawTokens.push({ text: w, isDesc: false }))

   if (cleanEmoji) {
      rawTokens.push({ text: cleanEmoji, isDesc: false, isEmoji: true })
   }

   if (cleanDesc) {
      const descWords = cleanDesc.split(/\s+/).filter(Boolean)
      descWords.forEach((w, idx) => {
         const isFirst = idx === 0
         const isLast = idx === descWords.length - 1
         rawTokens.push({
            prefix: isFirst ? '(' : undefined,
            text: w,
            suffix: isLast ? ')' : undefined,
            isDesc: true,
         })
      })
   }

   // 1. Одиночное слово без описания (СИГ, ЯЗЬ, СУДАК, ТЕРПУГ, СКУМБРИЯ, ПОТРАШЕННАЯ):
   if (!cleanDesc && !cleanEmoji && rawTokens.length === 1) {
      const singleToken = rawTokens[0]
      const wCoeff = measureOnestTextWidth(singleToken.text, 1)
      const fitSize = Math.floor(maxW / Math.max(0.1, wCoeff))
      const fontSize = Math.max(36, Math.min(220, fitSize))
      const titleHeight = fontSize

      const targetZoneH = 215
      const diff = Math.max(0, targetZoneH - titleHeight)

      const dynamicTitleY = Math.round(28 + diff * 0.44)
      const dynamicTitleTopPercent = Number(
         (4.6 + (diff * 0.44 / 614) * 100).toFixed(2)
      )

      const dynamicPriceY = 340
      const dynamicPriceTopPercent = 12.0

      return {
         fontSize,
         scaleY: 1.0,
         linesCount: 1,
         titleHeight,
         dynamicTitleY,
         dynamicTitleTopPercent,
         dynamicPriceY,
         dynamicPriceTopPercent,
         lines: [[singleToken]],
      }
   }

   // 2. Многословное название или название с описанием (КОЛБАСА (ФОРЕЛЬ, ТУНЕЦ, МАСЛЯНАЯ), СИГ (ПОТРОШЕННЫЙ)):
   let fontSize = 36
   let bestLines: TitleToken[][] = [rawTokens]
   let linesCount = 2

   for (let sz = 140; sz >= 36; sz -= 2) {
      const candidateLines: TitleToken[][] = []
      let curLine: TitleToken[] = []
      let curW = 0
      const spaceW = 0.32 * sz
      let hasOverflow = false

      for (const t of rawTokens) {
         const tW = t.isEmoji
            ? sz * 1.15
            : measureOnestTextWidth(
                 (t.prefix || '') + t.text + (t.suffix || ''),
                 sz
              )
         if (tW > maxW) {
            hasOverflow = true
            break
         }
         const addedW = curLine.length > 0 ? spaceW + tW : tW

         if (curLine.length > 0 && curW + addedW > maxW) {
            candidateLines.push(curLine)
            curLine = [t]
            curW = tW
         } else {
            curLine.push(t)
            curW += addedW
         }
      }
      if (hasOverflow) continue
      if (curLine.length > 0) candidateLines.push(curLine)

      const totalH = candidateLines.length * sz * 1.08
      if (totalH <= maxMultiLineH) {
         fontSize = sz
         linesCount = candidateLines.length
         bestLines = candidateLines
         break
      }
   }

   const titleHeight = Math.round(linesCount * fontSize * 1.08)
   const targetZoneH = 215
   const diff = Math.max(0, targetZoneH - titleHeight)

   const dynamicTitleY = Math.round(28 + diff * 0.44)
   const dynamicTitleTopPercent = Number(
      (4.6 + (diff * 0.44 / 614) * 100).toFixed(2)
   )

   const dynamicPriceY = Math.round(340 - diff * 0.1)
   const dynamicPriceTopPercent = Number(
      (12.0 - (diff * 0.1 / 614) * 100).toFixed(2)
   )

   return {
      fontSize,
      scaleY: 1.0,
      linesCount,
      titleHeight,
      dynamicTitleY,
      dynamicTitleTopPercent,
      dynamicPriceY,
      dynamicPriceTopPercent,
      lines: bestLines,
   }
}

export const computeDynamicTitleFontSize = (
   title: string,
   desc: string
): number => {
   return computeDynamicTitleLayout(title, desc).fontSize
}

export const computeDynamicTitleScaleY = (
   title: string,
   desc: string
): number => {
   return 1.0
}

// Умное динамическое масштабирование цены по сетке (Grid Auto-Scaling):
export const computeDynamicPriceFontSize = (
   price: string,
   isPromo: boolean = false
): number => {
   const cleanPrice = (price || '0').trim()
   const len = cleanPrice.length
   if (isPromo) {
      if (len <= 3) return 200
      if (len <= 4) return 184
      if (len <= 5) return 154
      if (len <= 6) return 130
      return 112
   }
   if (len <= 3) return 226 // 250, 500, 324
   if (len <= 4) return 216 // 3333, 1111 (золотой эталон заказчика: ровно 216px!)
   if (len <= 5) return 180 // 12345
   if (len <= 6) return 150
   return 130
}

// Размер старой зачёркнутой цены в акционном блоке
export const computePromoOldPriceFontSize = (
   oldPrice: string,
   mainPriceSize: number
): number => {
   const len = (oldPrice || '').trim().length
   const base = Math.max(32, Math.min(48, Math.round(mainPriceSize * 0.25)))
   if (len >= 6) return Math.min(base, 36)
   if (len >= 5) return Math.min(base, 40)
   return base
}

// Единое вычисление актуальной цены и старой зачёркнутой цены (поддержка ввода новой акционной цены)
export const getEffectivePrices = (
   tag: PriceTagItem
): {
   isPromoActive: boolean
   mainPrice: string
   crossedOldPrice: string
} => {
   if (!tag.isPromo) {
      return {
         isPromoActive: false,
         mainPrice: (tag.price || '0').trim(),
         crossedOldPrice: '',
      }
   }
   const promo = (tag.promoPrice || '').trim()
   if (promo) {
      return {
         isPromoActive: true,
         mainPrice: promo,
         crossedOldPrice: (tag.price || '').trim(),
      }
   }
   const legacyOld = (tag.oldPrice || '').trim()
   return {
      isPromoActive: true,
      mainPrice: (tag.price || '0').trim(),
      crossedOldPrice: legacyOld,
   }
}

// Расчёт цвета и толщины шрифта для граммовки веса на основе заданной яркости (20..100%)
export const getWeightColors = (
   brightness: number = 80,
   isEco: boolean = false
): { color: string; borderColor: string; fontWeight: number } => {
   const b = Math.max(20, Math.min(100, brightness))
   if (isEco) {
      // Для белого листа (эконом-печать): чем выше контрастность, тем темнее и четче текст
      const alpha = 0.45 + (b / 100) * 0.55
      const borderAlpha = 0.35 + (b / 100) * 0.45
      return {
         color: `rgba(15, 23, 42, ${alpha.toFixed(2)})`,
         borderColor: `rgba(15, 23, 42, ${borderAlpha.toFixed(2)})`,
         fontWeight: b >= 75 ? 600 : b >= 50 ? 500 : 400,
      }
   }

   // Для темного фона (синий/текстуры):
   // При 100%: #ffffff (чистый яркий белый, максимальная читабельность)
   // При 90%: #f1f5f9 (яркий ледяной белый)
   // При 80%: #e6ebf5 (сверхчеткий контрастный белый)
   // При 70%: #c8cad5 (светло-серебристый)
   // При 30%: #6c7290 (исходный приглушенный)
   const t = (b - 20) / 80 // 0 .. 1
   const r = Math.round(108 + t * (255 - 108))
   const g = Math.round(114 + t * (255 - 114))
   const blue = Math.round(144 + t * (255 - 144))
   const borderAlpha = (0.35 + t * 0.5).toFixed(2)

   return {
      color: `rgb(${r}, ${g}, ${blue})`,
      borderColor: `rgba(${r}, ${g}, ${blue}, ${borderAlpha})`,
      fontWeight: b >= 80 ? 600 : b >= 60 ? 500 : 400,
   }
}

// Конвертер пикселей (на базе холста 1024x614) в cqi для идеального масштабирования превью
export const pxToCqi = (pxValue: number): string => {
   return `${((pxValue / 1024) * 100).toFixed(3)}cqi`
}

const DEFAULT_TAG: PriceTagItem = {
   id: 'current',
   title: 'СИГ',
   description: '',
   weight: '100г',
   price: '3333',
   currency: '₽',
   processingType: 'VYAL',
   textureMode: 'auto',
   isItalic: true,
   underlineDescription: true,
   showLogo: true,
   productCode: '1154', // Код для весов по умолчанию (печатается на обороте)
   titleFontSize: 0, // 0 - умная авто-сетка (220px для Сиг/Язь)
   titleOffsetY: TOPFISH_DEFAULTS.titleOffsetY,
   titleOffsetX: TOPFISH_DEFAULTS.titleOffsetX,
   priceFontSize: 0, // 0 - умная авто-сетка (216px для 3333)
   priceOffsetY: TOPFISH_DEFAULTS.priceOffsetY,
   priceOffsetX: TOPFISH_DEFAULTS.priceOffsetX,
   weightFontSize: TOPFISH_DEFAULTS.weightFontSize,
   weightOffsetY: TOPFISH_DEFAULTS.weightOffsetY,
   weightOffsetX: TOPFISH_DEFAULTS.weightOffsetX,
   weightBrightness: TOPFISH_DEFAULTS.weightBrightness,
   badgeScale: TOPFISH_DEFAULTS.badgeScale,
   logoScale: TOPFISH_DEFAULTS.logoScale,
   isPromo: false,
   promoPrice: '',
   oldPrice: '',
   emoji: '',
   emojiPosition: 'price',
}

// Отрисовка оборотной стороны ценника на Canvas (крупный код товара для весов)
export async function drawTagBackToCanvas(
   tag: PriceTagItem,
   targetCanvas: HTMLCanvasElement,
   scale: number = 1
): Promise<void> {
   const baseW = 1024
   const baseH = 614
   targetCanvas.width = baseW * scale
   targetCanvas.height = baseH * scale

   const ctx = targetCanvas.getContext('2d')
   if (!ctx) return

   ctx.save()
   ctx.scale(scale, scale)

   // 1. Белый чистый фон (для экономичной двусторонней печати)
   ctx.fillStyle = '#ffffff'
   ctx.fillRect(0, 0, baseW, baseH)

   // 2. Серая пунктирная рамка для линии реза ценника
   ctx.strokeStyle = '#94a3b8'
   ctx.lineWidth = 2
   ctx.setLineDash([10, 10])
   ctx.strokeRect(6, 6, baseW - 12, baseH - 12)
   ctx.setLineDash([])

   // 3. Верхняя строка: Название товара и вид обработки
   const titleText = (tag.title || '').trim().toUpperCase()
   const descText = (tag.description || '').trim().toUpperCase()
   const procBadge =
      tag.processingType === 'CUSTOM'
         ? tag.customProcessingText || 'ТОП'
         : PROCESSING_TYPES[tag.processingType]?.badgeText || ''

   ctx.font = 'bold 36px "Onest", sans-serif'
   ctx.fillStyle = '#334155'
   ctx.textAlign = 'left'
   ctx.textBaseline = 'top'

   const maxTitleW = baseW - 240
   let fullTitle = titleText + (descText ? ` (${descText})` : '')
   if (ctx.measureText(fullTitle).width > maxTitleW) {
      while (
         fullTitle.length > 5 &&
         ctx.measureText(fullTitle + '...').width > maxTitleW
      ) {
         fullTitle = fullTitle.slice(0, -1).trim()
      }
      fullTitle += '...'
   }
   ctx.fillText(fullTitle, 48, 42)

   if (procBadge) {
      ctx.textAlign = 'right'
      ctx.font = '900 36px "Onest", sans-serif'
      ctx.fillStyle = '#475569'
      ctx.fillText(procBadge, baseW - 48, 42)
   }

   // Тонкая разделительная линия сверху
   ctx.strokeStyle = '#e2e8f0'
   ctx.lineWidth = 2
   ctx.beginPath()
   ctx.moveTo(48, 96)
   ctx.lineTo(baseW - 48, 96)
   ctx.stroke()

   // 4. ЦЕНТР: ОГРОМНЫЙ КОД ТОВАРА ДЛЯ ВЕСОВ
   const code = (tag.productCode || '').trim() || '—'

   // Подпись над кодом
   ctx.font = 'bold 28px "Onest", sans-serif'
   ctx.fillStyle = '#64748b'
   ctx.textAlign = 'center'
   ctx.textBaseline = 'middle'
   ctx.fillText('КОД ДЛЯ ВЕСОВ / PLU', baseW / 2, baseH / 2 - 80)

   // Огромные цифры кода
   const codeFontSize =
      code.length <= 4
         ? 200
         : code.length <= 6
           ? 160
           : code.length <= 8
             ? 120
             : 90
   ctx.font = `900 ${codeFontSize}px "Onest", sans-serif`
   ctx.fillStyle = '#0f172a'
   ctx.fillText(code, baseW / 2, baseH / 2 + 25)

   // 5. Нижняя разделительная линия и инфо
   ctx.strokeStyle = '#e2e8f0'
   ctx.lineWidth = 2
   ctx.beginPath()
   ctx.moveTo(48, baseH - 96)
   ctx.lineTo(baseW - 48, baseH - 96)
   ctx.stroke()

   ctx.font = 'bold 30px "Onest", sans-serif'
   ctx.fillStyle = '#94a3b8'
   ctx.textAlign = 'left'
   ctx.textBaseline = 'bottom'
   ctx.fillText('ТОПФИШ', 48, baseH - 42)

   const backPrices = getEffectivePrices(tag)
   if (backPrices.mainPrice) {
      const cleanWeight = formatWeightText(tag.weight)
      const priceStr = `${backPrices.mainPrice} ${tag.currency || '₽'}${cleanWeight ? ' / ' + cleanWeight : ''}`
      ctx.textAlign = 'right'
      ctx.fillStyle = '#1e293b'
      ctx.font = 'bold 34px "Onest", sans-serif'
      ctx.fillText(priceStr, baseW - 48, baseH - 42)
   }

   ctx.restore()
}

// Генератор PDF документа со строгой сеткой ценников 10см х 6см на листах А4 (8 шт на страницу)
// без белых межстрочных зазоров, с синими вылетами 1.5 мм слева и справа и точными метками реза
export async function generatePriceTagsPdf(
   tags: PriceTagItem[],
   drawFn: (
      tag: PriceTagItem,
      canvas: HTMLCanvasElement,
      scale?: number,
      sideSafeMarginPx?: number
   ) => Promise<void>,
   drawBackFn?: (
      tag: PriceTagItem,
      canvas: HTMLCanvasElement,
      scale?: number
   ) => Promise<void>,
   sideMode: 'both' | 'front_only' | 'back_only' = 'both'
): Promise<Blob> {
   const cardW = 283.465 // 100mm в pt (72 pt / inch * 100mm / 25.4mm)
   const cardH = 170.079 // 60mm в pt
   const bleedW = 4.252 // 1.5mm внешний синий вылет слева и справа от ценников
   const colX = [14.173, 297.638] // 5mm и 105mm слева
   const topMarginPt = 34.016 // 12mm сверху листа А4
   const row0Bottom = 841.89 - topMarginPt - cardH
   // 4 ряда вплотную друг к другу (0 мм зазора — убираем белую полосу между рядами для реза в 1 движение)
   const rowY = [
      row0Bottom,
      row0Bottom - cardH,
      row0Bottom - cardH * 2,
      row0Bottom - cardH * 3,
   ]

   const tagsPerPage = 8
   const numBatches = Math.max(1, Math.ceil(tags.length / tagsPerPage))

   const needFront = sideMode === 'both' || sideMode === 'front_only'
   const needBack =
      (sideMode === 'both' || sideMode === 'back_only') && !!drawBackFn

   type RenderedImg = {
      bytes: Uint8Array
      widthPx: number
      heightPx: number
      objNum: number
      leftRgb: [number, number, number]
      rightRgb: [number, number, number]
   }

   const sampleEdgeRgb = (
      canvas: HTMLCanvasElement,
      isRight: boolean
   ): [number, number, number] => {
      const fallback: [number, number, number] = [23 / 255, 29 / 255, 65 / 255]
      try {
         const ctx = canvas.getContext('2d')
         if (!ctx) return fallback
         const x = isRight ? canvas.width - 2 : 1
         // Сэмплируем цвет строго из верхней половины края (выше плашки ВЯЛ/Х/К внизу), чтобы полоса всегда была синей
         const ratios = [0.1, 0.22, 0.35, 0.48]
         let r = 0
         let g = 0
         let b = 0
         for (const ratio of ratios) {
            const y = Math.min(
               canvas.height - 1,
               Math.max(0, Math.round(canvas.height * ratio))
            )
            const px = ctx.getImageData(x, y, 1, 1).data
            r += px[0]
            g += px[1]
            b += px[2]
         }
         const n = ratios.length
         return [r / (n * 255), g / (n * 255), b / (n * 255)]
      } catch {
         return fallback
      }
   }

   const frontImages: RenderedImg[] = []
   const backImages: RenderedImg[] = []

   if (needFront) {
      for (const tag of tags) {
         const offCanvas = document.createElement('canvas')
         // 16px (~1.56мм) внутренний безопасный отступ по краям, чтобы нарезатель не задел "ВЯЛ" или граммовку
         await drawFn(tag, offCanvas, 1.5, 16)
         const leftRgb = sampleEdgeRgb(offCanvas, false)
         const rightRgb = sampleEdgeRgb(offCanvas, true)
         const dataUrl = offCanvas.toDataURL('image/jpeg', 0.92)
         const base64 = dataUrl.split(',')[1]
         const binaryStr = atob(base64)
         const bytes = new Uint8Array(binaryStr.length)
         for (let i = 0; i < binaryStr.length; i++)
            bytes[i] = binaryStr.charCodeAt(i)
         frontImages.push({
            bytes,
            widthPx: offCanvas.width,
            heightPx: offCanvas.height,
            objNum: 0,
            leftRgb,
            rightRgb,
         })
      }
   }

   if (needBack && drawBackFn) {
      for (const tag of tags) {
         const offCanvas = document.createElement('canvas')
         await drawBackFn(tag, offCanvas, 1.5)
         const dataUrl = offCanvas.toDataURL('image/jpeg', 0.92)
         const base64 = dataUrl.split(',')[1]
         const binaryStr = atob(base64)
         const bytes = new Uint8Array(binaryStr.length)
         for (let i = 0; i < binaryStr.length; i++)
            bytes[i] = binaryStr.charCodeAt(i)
         backImages.push({
            bytes,
            widthPx: offCanvas.width,
            heightPx: offCanvas.height,
            objNum: 0,
            leftRgb: [1, 1, 1],
            rightRgb: [1, 1, 1],
         })
      }
   }

   type PageSlot = {
      image: RenderedImg
      col: number
      row: number
   }
   type PdfPage = {
      slots: PageSlot[]
      isBack: boolean
   }
   const pdfPages: PdfPage[] = []

   for (let b = 0; b < numBatches; b++) {
      const start = b * tagsPerPage
      const count = Math.min(tagsPerPage, tags.length - start)

      // 1. Лицевая страница
      if (needFront) {
         const pageSlots: PageSlot[] = []
         for (let slot = 0; slot < count; slot++) {
            const tagIdx = start + slot
            const col = slot % 2
            const row = Math.floor(slot / 2)
            if (frontImages[tagIdx]) {
               pageSlots.push({ image: frontImages[tagIdx], col, row })
            }
         }
         pdfPages.push({ slots: pageSlots, isBack: false })
      }

      // 2. Оборотная страница (ГОРИЗОНТАЛЬНО ЗЕРКАЛЬНАЯ по колонкам для идеального двустороннего переворота)
      if (needBack) {
         const pageSlots: PageSlot[] = []
         const numRows = Math.ceil(count / 2)
         for (let r = 0; r < numRows; r++) {
            const leftIdx = start + r * 2 // был слева на лице
            const rightIdx = start + r * 2 + 1 // был справа на лице (если есть)

            // На обороте: правый тег печатается СЛЕВА (col 0)
            if (rightIdx < start + count && backImages[rightIdx]) {
               pageSlots.push({ image: backImages[rightIdx], col: 0, row: r })
            }
            // На обороте: левый тег печатается СПРАВА (col 1)
            if (leftIdx < start + count && backImages[leftIdx]) {
               pageSlots.push({ image: backImages[leftIdx], col: 1, row: r })
            }
         }
         pdfPages.push({ slots: pageSlots, isBack: true })
      }
   }

   const totalPages = pdfPages.length
   let objCounter = 3 + totalPages * 2

   const allImages: RenderedImg[] = []
   frontImages.forEach((img) => {
      img.objNum = objCounter++
      allImages.push(img)
   })
   backImages.forEach((img) => {
      img.objNum = objCounter++
      allImages.push(img)
   })

   const chunks: (Uint8Array | string)[] = []
   const offsets: number[] = []
   let currentOffset = 0

   function addString(str: string) {
      chunks.push(str)
      currentOffset += str.length
   }

   function addBytes(bytes: Uint8Array) {
      chunks.push(bytes)
      currentOffset += bytes.length
   }

   addString('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n')

   // Obj 1: Catalog
   offsets[1] = currentOffset
   addString('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')

   // Obj 2: Pages
   const kids: string[] = []
   for (let i = 0; i < totalPages; i++) {
      kids.push(`${3 + i * 2} 0 R`)
   }
   offsets[2] = currentOffset
   addString(
      `2 0 obj\n<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${totalPages} >>\nendobj\n`
   )

   // Страницы
   for (let p = 0; p < totalPages; p++) {
      const pageObjNum = 3 + p * 2
      const contentObjNum = 4 + p * 2
      const page = pdfPages[p]
      const pageSlots = page.slots

      let contentStream = 'q\n'
      const pageXObjects: { name: string; objNum: number }[] = []

      // Для лицевой стороны рисуем синий вылет 1.5 мм слева и справа от ценников и сплошную подложку под рядами
      if (!page.isBack && pageSlots.length > 0) {
         const rowsMap = new Map<number, PageSlot[]>()
         for (const slot of pageSlots) {
            const list = rowsMap.get(slot.row) || []
            list.push(slot)
            rowsMap.set(slot.row, list)
         }
         rowsMap.forEach((slotsInRow, rIdx) => {
            slotsInRow.sort((a, b) => a.col - b.col)
            const firstSlot = slotsInRow[0]
            const lastSlot = slotsInRow[slotsInRow.length - 1]
            const y = rowY[rIdx]
            const [lr, lg, lb] = firstSlot.image.leftRgb
            const [rr, rg, rb] = lastSlot.image.rightRgb

            // Левый вылет 1.5 мм синим цветом (слева от левой линии реза и шильдика)
            const leftBleedX = colX[firstSlot.col] - bleedW
            contentStream += `q ${lr.toFixed(3)} ${lg.toFixed(3)} ${lb.toFixed(3)} rg ${leftBleedX.toFixed(3)} ${(y - 0.15).toFixed(3)} ${(bleedW + 1.0).toFixed(3)} ${(cardH + 0.3).toFixed(3)} re f Q\n`

            // Правый вылет 1.5 мм синим цветом (справа от правой линии реза)
            const rightBleedX = colX[lastSlot.col] + cardW - 1.0
            contentStream += `q ${rr.toFixed(3)} ${rg.toFixed(3)} ${rb.toFixed(3)} rg ${rightBleedX.toFixed(3)} ${(y - 0.15).toFixed(3)} ${(bleedW + 1.0).toFixed(3)} ${(cardH + 0.3).toFixed(3)} re f Q\n`

            // Сплошная синяя подложка за рядом, исключающая просвет белой полосы на стыках
            const bgStartX = colX[firstSlot.col]
            const bgEndX = colX[lastSlot.col] + cardW
            contentStream += `q ${lr.toFixed(3)} ${lg.toFixed(3)} ${lb.toFixed(3)} rg ${bgStartX.toFixed(3)} ${(y - 0.15).toFixed(3)} ${(bgEndX - bgStartX).toFixed(3)} ${(cardH + 0.3).toFixed(3)} re f Q\n`
         })
      }

      pageSlots.forEach((slot, sIdx) => {
         const imgName = `ImP${p + 1}_${sIdx + 1}`
         pageXObjects.push({ name: imgName, objNum: slot.image.objNum })
         const x = colX[slot.col].toFixed(3)
         const y = rowY[slot.row].toFixed(3)
         contentStream += `q ${cardW.toFixed(3)} 0 0 ${cardH.toFixed(3)} ${x} ${y} cm /${imgName} Do Q\n`
      })

      // Метки реза (чёрточки): ровно по границам ценников 100х60 мм (в самом верху по краю шильдика и внизу)
      if (pageSlots.length > 0) {
         const tickLen = 14.173 // 5 mm длина чёрточки
         const gapPt = 1.0 // аккуратный зазор от края ценника (~0.35 мм)

         // Группируем крайние ряды для каждой вертикальной линии реза X
         const xBounds = new Map<string, { minRow: number; maxRow: number }>()
         for (const s of pageSlots) {
            const edges = [colX[s.col].toFixed(3), (colX[s.col] + cardW).toFixed(3)]
            for (const xKey of edges) {
               const cur = xBounds.get(xKey)
               if (!cur) {
                  xBounds.set(xKey, { minRow: s.row, maxRow: s.row })
               } else {
                  cur.minRow = Math.min(cur.minRow, s.row)
                  cur.maxRow = Math.max(cur.maxRow, s.row)
               }
            }
         }

         contentStream += 'q 0.75 w 0.100 0.100 0.100 RG\n'
         xBounds.forEach(({ minRow, maxRow }, xStr) => {
            const topY = rowY[minRow] + cardH
            const bottomY = rowY[maxRow]
            // Чёрточка в самом верху ценника (ровно по левому краю шильдика, центру и правому краю перед вылетом)
            contentStream += `${xStr} ${(topY + gapPt).toFixed(3)} m ${xStr} ${(topY + gapPt + tickLen).toFixed(3)} l S\n`
            // Ответная чёрточка снизу под последним рядом этой колонки
            contentStream += `${xStr} ${(bottomY - gapPt).toFixed(3)} m ${xStr} ${(bottomY - gapPt - tickLen).toFixed(3)} l S\n`
         })

         // Горизонтальные чёрточки строго снаружи синих вылетов в белом поле (без белых точек на углах)
         if (!page.isBack) {
            const leftSideTicks = new Set<string>()
            const rightSideTicks = new Set<string>()
            const rowsMap = new Map<number, PageSlot[]>()
            for (const slot of pageSlots) {
               const list = rowsMap.get(slot.row) || []
               list.push(slot)
               rowsMap.set(slot.row, list)
            }
            rowsMap.forEach((slotsInRow, rIdx) => {
               slotsInRow.sort((a, b) => a.col - b.col)
               const leftX = colX[slotsInRow[0].col]
               const rightX = colX[slotsInRow[slotsInRow.length - 1].col] + cardW
               const yBottom = rowY[rIdx]
               const yTop = yBottom + cardH
               leftSideTicks.add(`${leftX.toFixed(3)}|${yTop.toFixed(3)}`)
               leftSideTicks.add(`${leftX.toFixed(3)}|${yBottom.toFixed(3)}`)
               rightSideTicks.add(`${rightX.toFixed(3)}|${yTop.toFixed(3)}`)
               rightSideTicks.add(`${rightX.toFixed(3)}|${yBottom.toFixed(3)}`)
            })

            const hTickLen = 7.5 // ~2.6 mm в белом поле снаружи вылета
            leftSideTicks.forEach((entry) => {
               const [xStr, yStr] = entry.split('|')
               const bleedStart = Number(xStr) - bleedW
               contentStream += `${(bleedStart - gapPt - hTickLen).toFixed(3)} ${yStr} m ${(bleedStart - gapPt).toFixed(3)} ${yStr} l S\n`
            })
            rightSideTicks.forEach((entry) => {
               const [xStr, yStr] = entry.split('|')
               const bleedEnd = Number(xStr) + bleedW
               contentStream += `${(bleedEnd + gapPt).toFixed(3)} ${yStr} m ${(bleedEnd + gapPt + hTickLen).toFixed(3)} ${yStr} l S\n`
            })
         }
         contentStream += 'Q\n'
      }

      contentStream += 'Q\n'

      const xobjDict = pageXObjects
         .map((img) => `/${img.name} ${img.objNum} 0 R`)
         .join(' ')
      offsets[pageObjNum] = currentOffset
      addString(
         `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.276 841.890] /Resources << /XObject << ${xobjDict} >> /ProcSet [/PDF /ImageC] >> /Contents ${contentObjNum} 0 R >>\nendobj\n`
      )

      offsets[contentObjNum] = currentOffset
      addString(
         `${contentObjNum} 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}\nendstream\nendobj\n`
      )
   }

   // Объекты картинок
   for (const img of allImages) {
      offsets[img.objNum] = currentOffset
      addString(
         `${img.objNum} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${img.widthPx} /Height ${img.heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.bytes.length} >>\nstream\n`
      )
      addBytes(img.bytes)
      addString('\nendstream\nendobj\n')
   }

   // Xref
   const startXref = currentOffset
   const totalObjs = objCounter
   let xref = `xref\n0 ${totalObjs}\n0000000000 65535 f \n`
   for (let i = 1; i < totalObjs; i++) {
      const off = String(offsets[i] || 0).padStart(10, '0')
      xref += `${off} 00000 n \n`
   }
   addString(xref)

   // Trailer
   addString(
      `trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${startXref}\n%%EOF\n`
   )

   const blobParts: any[] = chunks.map((chunk) => {
      if (typeof chunk === 'string') {
         const arr = new Uint8Array(chunk.length)
         for (let i = 0; i < chunk.length; i++) {
            arr[i] = chunk.charCodeAt(i) & 0xff
         }
         return arr
      }
      return chunk
   })

   return new Blob(blobParts, { type: 'application/pdf' })
}

// Генератор Word (.doc) документа с точной таблицей 10см х 6см на листах А4 в формате MHTML
// с поддержкой двусторонней печати и встроенными изображениями ценников
export async function generatePriceTagsWord(
   tags: PriceTagItem[],
   drawFn: (
      tag: PriceTagItem,
      canvas: HTMLCanvasElement,
      scale?: number,
      sideSafeMarginPx?: number
   ) => Promise<void>,
   drawBackFn?: (
      tag: PriceTagItem,
      canvas: HTMLCanvasElement,
      scale?: number
   ) => Promise<void>,
   sideMode: 'both' | 'front_only' | 'back_only' = 'both'
): Promise<Blob> {
   const needFront = sideMode === 'both' || sideMode === 'front_only'
   const needBack =
      (sideMode === 'both' || sideMode === 'back_only') && !!drawBackFn

   const frontImagesBase64: string[] = []
   const backImagesBase64: string[] = []

   if (needFront) {
      for (const tag of tags) {
         const offCanvas = document.createElement('canvas')
         await drawFn(tag, offCanvas, 1.5, 16)
         frontImagesBase64.push(offCanvas.toDataURL('image/jpeg', 0.92))
      }
   }

   if (needBack && drawBackFn) {
      for (const tag of tags) {
         const offCanvas = document.createElement('canvas')
         await drawBackFn(tag, offCanvas, 1.5)
         backImagesBase64.push(offCanvas.toDataURL('image/jpeg', 0.92))
      }
   }

   const tagsPerPage = 8
   const numBatches = Math.max(1, Math.ceil(tags.length / tagsPerPage))
   let pagesHtml = ''

   for (let b = 0; b < numBatches; b++) {
      const start = b * tagsPerPage
      const count = Math.min(tagsPerPage, tags.length - start)

      // 1. Лицевая таблица
      if (needFront) {
         let rowsHtml = ''
         for (let r = 0; r < 4; r++) {
            const idx1 = start + r * 2
            const idx2 = start + r * 2 + 1

            const img1 =
               idx1 < start + count && frontImagesBase64[idx1]
                  ? `<img src="cid:tag_front_${idx1}" style="width:100mm; height:60mm; display:block;" width="378" height="227" alt="Ценник 10x6см" />`
                  : ''
            const img2 =
               idx2 < start + count && frontImagesBase64[idx2]
                  ? `<img src="cid:tag_front_${idx2}" style="width:100mm; height:60mm; display:block;" width="378" height="227" alt="Ценник 10x6см" />`
                  : ''

            rowsHtml += `
            <tr style="height:60mm;">
              <td style="width:100mm; height:60mm; padding:0; border:0; text-align:center; vertical-align:middle;">${img1}</td>
              <td style="width:100mm; height:60mm; padding:0; border:0; text-align:center; vertical-align:middle;">${img2}</td>
            </tr>`
         }

         const isLast = !needBack && b === numBatches - 1
         pagesHtml += `
         <div class="Section1" ${!isLast ? 'style="page-break-after:always;"' : ''}>
           <div style="font-size:10pt; color:#666; margin-bottom:2mm; text-align:center;">
             Лист ${b * (needBack ? 2 : 1) + 1} • Лицевая сторона ценников (10×6 см)
           </div>
           <table style="width:200mm; border-collapse:collapse; margin:0 auto; table-layout:fixed;" cellpadding="0" cellspacing="0">
             ${rowsHtml}
           </table>
         </div>`
      }

      // 2. Оборотная таблица (зеркальная по колонкам для двухсторонней печати)
      if (needBack) {
         let rowsHtml = ''
         for (let r = 0; r < 4; r++) {
            const leftIdx = start + r * 2 + 1 // зеркально: справа налево
            const rightIdx = start + r * 2

            const imgLeft =
               leftIdx < start + count && backImagesBase64[leftIdx]
                  ? `<img src="cid:tag_back_${leftIdx}" style="width:100mm; height:60mm; display:block;" width="378" height="227" alt="Код для весов 10x6см" />`
                  : ''
            const imgRight =
               rightIdx < start + count && backImagesBase64[rightIdx]
                  ? `<img src="cid:tag_back_${rightIdx}" style="width:100mm; height:60mm; display:block;" width="378" height="227" alt="Код для весов 10x6см" />`
                  : ''

            rowsHtml += `
            <tr style="height:60mm;">
              <td style="width:100mm; height:60mm; padding:0; border:0; text-align:center; vertical-align:middle;">${imgLeft}</td>
              <td style="width:100mm; height:60mm; padding:0; border:0; text-align:center; vertical-align:middle;">${imgRight}</td>
            </tr>`
         }

         const isLast = b === numBatches - 1
         pagesHtml += `
         <div class="Section1" ${!isLast ? 'style="page-break-after:always;"' : ''}>
           <div style="font-size:10pt; color:#666; margin-bottom:2mm; text-align:center;">
             Лист ${b * 2 + 2} • Оборотная сторона (крупные коды для весов / PLU)
           </div>
           <table style="width:200mm; border-collapse:collapse; margin:0 auto; table-layout:fixed;" cellpadding="0" cellspacing="0">
             ${rowsHtml}
           </table>
         </div>`
      }
   }

   const docHtml = `
    <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
    <head>
      <meta charset='utf-8'>
      <!--[if gte mso 9]>
      <xml>
        <w:WordDocument>
          <w:View>Print</w:View>
          <w:Zoom>100</w:Zoom>
          <w:DoNotOptimizeForBrowser/>
        </w:WordDocument>
      </xml>
      <![endif]-->
      <style>
        @page Section1 {
          size: 210mm 297mm;
          margin: 8mm 5mm 5mm 5mm;
          mso-header-margin: 0mm;
          mso-footer-margin: 0mm;
          mso-paper-source: 0;
        }
        div.Section1 { page: Section1; }
        body { font-family: Arial, sans-serif; margin: 0; padding: 0; background: #ffffff; }
        table { border-collapse: collapse; }
      </style>
    </head>
    <body>
      ${pagesHtml}
    </body>
    </html>
  `

   // Формируем MHTML (MIME multipart/related), чтобы Word корректно отображал встроенные картинки
   const boundary = '----=_NextPart_TopFish_' + Math.floor(Math.random() * 1e9)
   let mimeParts = ''

   if (needFront) {
      frontImagesBase64.forEach((dataUri, i) => {
         const rawBase64 = dataUri.replace(/^data:image\/jpeg;base64,/, '')
         const wrapped = rawBase64.match(/.{1,76}/g)?.join('\r\n') || rawBase64
         mimeParts += `\r\n--${boundary}\r\n`
         mimeParts += `Content-Type: image/jpeg\r\n`
         mimeParts += `Content-Transfer-Encoding: base64\r\n`
         mimeParts += `Content-Location: tag_front_${i}\r\n`
         mimeParts += `Content-ID: <tag_front_${i}>\r\n\r\n`
         mimeParts += wrapped + '\r\n'
      })
   }

   if (needBack) {
      backImagesBase64.forEach((dataUri, i) => {
         const rawBase64 = dataUri.replace(/^data:image\/jpeg;base64,/, '')
         const wrapped = rawBase64.match(/.{1,76}/g)?.join('\r\n') || rawBase64
         mimeParts += `\r\n--${boundary}\r\n`
         mimeParts += `Content-Type: image/jpeg\r\n`
         mimeParts += `Content-Transfer-Encoding: base64\r\n`
         mimeParts += `Content-Location: tag_back_${i}\r\n`
         mimeParts += `Content-ID: <tag_back_${i}>\r\n\r\n`
         mimeParts += wrapped + '\r\n'
      })
   }

   const mhtml = [
      'MIME-Version: 1.0',
      `Content-Type: multipart/related; type="text/html"; boundary="${boundary}"`,
      '',
      `--${boundary}`,
      'Content-Type: text/html; charset="utf-8"',
      'Content-Transfer-Encoding: 7bit',
      '',
      docHtml,
      mimeParts,
      `--${boundary}--`,
      '',
   ].join('\r\n')

   return new Blob([mhtml], { type: 'application/msword;charset=utf-8' })
}

function PriceTagTitleLines({
   lines,
   underlineDescription,
   keyPrefix,
}: {
   lines: TitleToken[][]
   underlineDescription: boolean
   keyPrefix: string
}) {
   return (
      <div className='tracking-tight'>
         {lines.map((lineTokens, lineIdx) => (
            <div key={`${keyPrefix}-l-${lineIdx}`} className='whitespace-nowrap'>
               {lineTokens.map((token, tIdx) => (
                  <span key={`${keyPrefix}-t-${tIdx}`}>
                     {tIdx > 0 ? ' ' : ''}
                     {token.prefix || ''}
                     {token.isEmoji ? (
                        <span
                           style={{
                              fontStyle: 'normal',
                              fontFamily:
                                 '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif',
                           }}
                        >
                           {token.text}
                        </span>
                     ) : (
                        <span
                           style={{
                              textDecoration:
                                 token.isDesc && underlineDescription
                                    ? 'underline'
                                    : 'none',
                              textUnderlineOffset: '0.08em',
                              textDecorationThickness: '0.05em',
                           }}
                        >
                           {token.text}
                        </span>
                     )}
                     {token.suffix || ''}
                  </span>
               ))}
            </div>
         ))}
      </div>
   )
}

function PriceTagPriceBlock({
   tag,
   priceFontSize,
   weightFontSize,
   priceOffsetX,
   priceOffsetY,
   weightOffsetX,
   weightOffsetY,
   weightBrightness,
   toUnit,
   rightPaddingPercent,
}: {
   tag: PriceTagItem
   priceFontSize: number
   weightFontSize: number
   priceOffsetX: number
   priceOffsetY: number
   weightOffsetX: number
   weightOffsetY: number
   weightBrightness: number
   toUnit: (px: number) => string
   rightPaddingPercent: string
}) {
   const {
      isPromoActive,
      mainPrice: effectiveMainPrice,
      crossedOldPrice: cleanOldPrice,
   } = getEffectivePrices(tag)
   const cleanWeight = formatWeightText(tag.weight)
   const curr = (tag.currency || '₽').trim() || '₽'
   const priceEmoji =
      tag.emoji && (tag.emojiPosition || 'price') === 'price' ? tag.emoji : ''
   const weightStyles = getWeightColors(weightBrightness, false)

   const oldPriceSize = computePromoOldPriceFontSize(cleanOldPrice, priceFontSize)
   const arrowW = Math.round(oldPriceSize * 0.56)
   const arrowH = Math.round(oldPriceSize * 0.86)
   const extraWeightX = weightOffsetX - TOPFISH_DEFAULTS.weightOffsetX
   const extraWeightY = weightOffsetY - TOPFISH_DEFAULTS.weightOffsetY

   return (
      <div
         className='absolute inset-x-0 bottom-0 top-[12%] flex items-center justify-end pointer-events-none'
         style={{ paddingRight: rightPaddingPercent }}
      >
         <div
            className={`flex ${isPromoActive ? 'items-center' : 'items-start'} justify-end`}
            style={{
               gap: isPromoActive ? toUnit(20) : undefined,
               transform: `translate(${toUnit(priceOffsetX)}, ${toUnit(priceOffsetY)})`,
            }}
         >
            {priceEmoji && (
               <span
                  className='leading-none select-none self-center shrink-0'
                  style={{
                     fontSize: toUnit(Math.round(priceFontSize * 0.48)),
                     marginRight: isPromoActive ? toUnit(-4) : toUnit(12),
                     fontFamily:
                        '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif',
                  }}
               >
                  {priceEmoji}
               </span>
            )}

            {/* Главная цена */}
            <div
               className='flex items-baseline font-black tracking-tight select-none'
               style={{
                  fontFamily: '"Onest", sans-serif',
                  fontSize: toUnit(priceFontSize),
                  color: isPromoActive ? PROMO_CORAL_COLOR : '#ffffff',
                  lineHeight: 1,
               }}
            >
               <span>{effectiveMainPrice || '0'}</span>
               <span style={{ marginLeft: isPromoActive ? '0.11em' : '0.14em' }}>
                  {curr}
               </span>
            </div>

            {isPromoActive ? (
               /* Правый акционный стек: старая цена (зачеркнутая) + стрелка вниз + граммовка */
               <div
                  className='flex flex-col items-center justify-center shrink-0 select-none'
                  style={{
                     gap: toUnit(10),
                     transform:
                        extraWeightX !== 0 || extraWeightY !== 0
                           ? `translate(${toUnit(extraWeightX)}, ${toUnit(extraWeightY)})`
                           : undefined,
                  }}
               >
                  {cleanOldPrice && (
                     <div
                        className='relative inline-flex items-baseline italic font-bold leading-none'
                        style={{
                           fontFamily: '"Onest", sans-serif',
                           fontSize: toUnit(oldPriceSize),
                           color: PROMO_OLD_PRICE_COLOR,
                        }}
                     >
                        <span>{cleanOldPrice}</span>
                        <span style={{ marginLeft: '0.12em' }}>{curr}</span>
                        <svg
                           className='absolute inset-0 w-full h-full overflow-visible pointer-events-none'
                           viewBox='0 0 100 36'
                           preserveAspectRatio='none'
                        >
                           <line
                              x1='-3'
                              y1='28'
                              x2='103'
                              y2='7'
                              stroke={PROMO_OLD_PRICE_COLOR}
                              strokeWidth='3.2'
                              strokeLinecap='round'
                           />
                        </svg>
                     </div>
                  )}

                  <div
                     className='flex items-center justify-center'
                     style={{ gap: toUnit(12) }}
                  >
                     <svg
                        viewBox='0 0 28 44'
                        fill='none'
                        style={{
                           width: toUnit(arrowW),
                           height: toUnit(arrowH),
                        }}
                     >
                        <path
                           d='M14 3V39M4 28L14 39L24 28'
                           stroke={PROMO_CORAL_COLOR}
                           strokeWidth='5.4'
                           strokeLinecap='round'
                           strokeLinejoin='round'
                        />
                     </svg>

                     {cleanWeight && (
                        <div
                           className='rounded-full italic tracking-wide flex items-center justify-center shrink-0'
                           style={{
                              fontSize: toUnit(weightFontSize),
                              lineHeight: 1.1,
                              fontFamily: '"Onest", sans-serif',
                              fontWeight: weightStyles.fontWeight,
                              color: weightStyles.color,
                              border: `1px solid ${weightStyles.borderColor}`,
                              padding: `${toUnit(Math.round(weightFontSize * 0.18))} ${toUnit(Math.round(weightFontSize * 0.52))}`,
                           }}
                        >
                           {cleanWeight}
                        </div>
                     )}
                  </div>
               </div>
            ) : (
               /* Обычная граммовка */
               cleanWeight && (
                  <div
                     className='-mt-0.5 rounded-full italic tracking-wide flex items-center justify-center shrink-0 select-none'
                     style={{
                        marginLeft: toUnit(26),
                        fontSize: toUnit(weightFontSize),
                        lineHeight: 1.1,
                        fontFamily: '"Onest", sans-serif',
                        fontWeight: weightStyles.fontWeight,
                        color: weightStyles.color,
                        border: `1px solid ${weightStyles.borderColor}`,
                        padding: `${toUnit(Math.round(weightFontSize * 0.18))} ${toUnit(Math.round(weightFontSize * 0.52))}`,
                        transform: `translate(${toUnit(weightOffsetX)}, ${toUnit(weightOffsetY)})`,
                     }}
                  >
                     {cleanWeight}
                  </div>
               )
            )}
         </div>
      </div>
   )
}

function PriceTagMiniPreview({
   tag,
   side = 'front',
}: {
   tag: PriceTagItem
   side?: 'front' | 'back'
}) {
   const proc =
      tag.processingType === 'CUSTOM'
         ? {
              badgeText: tag.customProcessingText || 'ТОП',
              colorStart: tag.customColorStart || '#2b81b0',
              colorEnd: tag.customColorEnd || '#a9e1ff',
           }
         : PROCESSING_TYPES[tag.processingType]

   const tagTexture =
      tag.textureMode === 'custom' && tag.customTextureUrl
         ? tag.customTextureUrl
         : tag.textureMode === 'solid' || tag.textureMode === 'solid_blue'
           ? ''
           : tag.textureMode === 'auto'
             ? tag.processingType === 'CUSTOM'
                ? '/textures/xk.jpg'
                : PROCESSING_TYPES[tag.processingType].textureUrl
             : `/textures/${tag.textureMode}.jpg`

   const cleanWeight = formatWeightText(tag.weight)

   if (side === 'back') {
      const code = (tag.productCode || '').trim() || '—'
      return (
         <div
            className='relative w-full aspect-[10/6] select-none overflow-hidden bg-white border-2 border-dashed border-slate-300 p-[3.5%] flex flex-col justify-between'
            style={{
               containerType: 'inline-size',
               fontFamily: '"Onest", sans-serif',
            }}
         >
            <div className='flex items-center justify-between border-b border-slate-200 pb-[2%]'>
               <div
                  className='font-bold text-slate-800 uppercase tracking-tight truncate max-w-[75%]'
                  style={{ fontSize: '4.2cqi' }}
               >
                  <span>{tag.title || 'НАЗВАНИЕ'}</span>
                  {tag.description && (
                     <span className='text-slate-500 font-semibold ml-1'>
                        ({tag.description})
                     </span>
                  )}
               </div>
               <div
                  className='font-black text-slate-700 uppercase shrink-0'
                  style={{ fontSize: '4.2cqi' }}
               >
                  {proc.badgeText}
               </div>
            </div>

            <div className='flex flex-col items-center justify-center text-center'>
               <span
                  className='font-bold uppercase tracking-widest text-slate-400'
                  style={{ fontSize: '3.2cqi' }}
               >
                  КОД ДЛЯ ВЕСОВ / PLU
               </span>
               <span
                  className='font-black text-slate-900 tracking-wider leading-none'
                  style={{
                     fontSize:
                        code.length <= 4
                           ? '21cqi'
                           : code.length <= 6
                             ? '16cqi'
                             : '12cqi',
                  }}
               >
                  {code}
               </span>
            </div>

            <div className='flex items-center justify-between border-t border-slate-200 pt-[2%]'>
               <span
                  className='font-extrabold text-slate-400 tracking-wider uppercase'
                  style={{ fontSize: '3.4cqi' }}
               >
                  ТОПФИШ
               </span>
               <div
                  className='font-bold text-slate-800'
                  style={{ fontSize: '3.8cqi' }}
               >
                  <span>
                     {getEffectivePrices(tag).mainPrice} {tag.currency || '₽'}
                  </span>
                  {cleanWeight && (
                     <span className='text-slate-500 font-semibold ml-1'>
                        / {cleanWeight}
                     </span>
                  )}
               </div>
            </div>
         </div>
      )
   }

   const titleEmoji = tag.emoji && tag.emojiPosition === 'title' ? tag.emoji : ''
   const itemLayout = computeDynamicTitleLayout(
      tag.title,
      tag.description,
      titleEmoji
   )
   const itemTitleFontSize = tag.titleFontSize || itemLayout.fontSize
   const itemPriceFontSize =
      tag.priceFontSize ||
      computeDynamicPriceFontSize(
         getEffectivePrices(tag).mainPrice,
         Boolean(tag.isPromo)
      )
   const itemWeightFontSize =
      tag.weightFontSize || TOPFISH_DEFAULTS.weightFontSize
   const itemTitleOffsetX =
      tag.titleOffsetX !== undefined
         ? tag.titleOffsetX
         : TOPFISH_DEFAULTS.titleOffsetX
   const itemTitleOffsetY =
      tag.titleOffsetY !== undefined
         ? tag.titleOffsetY
         : TOPFISH_DEFAULTS.titleOffsetY
   const itemPriceOffsetX =
      tag.priceOffsetX !== undefined
         ? tag.priceOffsetX
         : TOPFISH_DEFAULTS.priceOffsetX
   const itemPriceOffsetY =
      tag.priceOffsetY !== undefined
         ? tag.priceOffsetY
         : TOPFISH_DEFAULTS.priceOffsetY
   const itemWeightOffsetX =
      tag.weightOffsetX !== undefined
         ? tag.weightOffsetX
         : TOPFISH_DEFAULTS.weightOffsetX
   const itemWeightOffsetY =
      tag.weightOffsetY !== undefined
         ? tag.weightOffsetY
         : TOPFISH_DEFAULTS.weightOffsetY
   const itemWeightBrightness =
      tag.weightBrightness !== undefined
         ? tag.weightBrightness
         : TOPFISH_DEFAULTS.weightBrightness
   const itemBadgeScale = tag.badgeScale || TOPFISH_DEFAULTS.badgeScale
   const itemLogoScale = tag.logoScale || TOPFISH_DEFAULTS.logoScale

   return (
      <div
         className='relative w-full aspect-[10/6] overflow-hidden select-none'
         style={{
            containerType: 'inline-size',
            backgroundColor: '#171d41',
            backgroundImage: tagTexture ? `url(${tagTexture})` : 'none',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
         }}
      >
         <div
            className='absolute left-[4.8%] max-w-[90%] text-white'
            style={{
               top: itemLayout.dynamicTitleTopPercent + '%',
               fontFamily: '"Onest", sans-serif',
               fontStyle: tag.isItalic ? 'italic' : 'normal',
               fontWeight: 700,
               textTransform: 'uppercase',
               lineHeight: 1.08,
               fontSize: pxToCqi(itemTitleFontSize),
               transform: `translate(${pxToCqi(itemTitleOffsetX)}, ${pxToCqi(itemTitleOffsetY)})`,
               padding: '0.4% 0.8%',
               maxWidth: '90.4%',
               wordBreak: 'normal',
               overflowWrap: 'normal',
            }}
         >
            <PriceTagTitleLines
               lines={itemLayout.lines}
               underlineDescription={tag.underlineDescription}
               keyPrefix='mp'
            />
         </div>

         <PriceTagPriceBlock
            tag={tag}
            priceFontSize={itemPriceFontSize}
            weightFontSize={itemWeightFontSize}
            priceOffsetX={itemPriceOffsetX}
            priceOffsetY={itemPriceOffsetY}
            weightOffsetX={itemWeightOffsetX}
            weightOffsetY={itemWeightOffsetY}
            weightBrightness={itemWeightBrightness}
            toUnit={pxToCqi}
            rightPaddingPercent={
               tag.isPromo ? '2.4%' : cleanWeight ? '1.4%' : '3.5%'
            }
         />

         <div
            className='absolute left-0 bottom-0 flex items-center justify-center font-black origin-bottom-left'
            style={{
               height: '24%',
               minWidth: '26%',
               paddingLeft: '3.5%',
               paddingRight: '3.5%',
               borderTopRightRadius: '22px',
               background: `linear-gradient(to right, ${proc.colorStart}, ${proc.colorEnd})`,
               color: '#151b32',
               fontSize: pxToCqi(Math.round(82 * (itemBadgeScale / 100))),
               fontFamily: '"Onest", sans-serif',
               lineHeight: 1,
               transform: `scale(${itemBadgeScale / 100})`,
               transformOrigin: 'bottom left',
            }}
         >
            {proc.badgeText}
         </div>

         {tag.showLogo && (
            <div
               className='absolute right-[3.6%] bottom-[4.8%] w-[23%] max-w-[240px] pointer-events-none origin-bottom-right'
               style={{
                  transform: `scale(${itemLogoScale / 100})`,
                  transformOrigin: 'bottom right',
               }}
            >
               <img
                  src='/Logo%20price.png'
                  alt='ТопФиш'
                  className='w-full h-auto object-contain drop-shadow-sm'
               />
            </div>
         )}
      </div>
   )
}

export default function PriceTagsTab() {
   const { user } = useAuth()
   const queueStorageKey = user?.id
      ? `topfish_price_tags_queue_${user.id}`
      : 'topfish_price_tags_queue'
   const batchStorageKey = user?.id
      ? `topfish_price_tags_batch_${user.id}`
      : 'topfish_price_tags_batch'

   const [activeMode, setActiveMode] = useState<'excel' | 'manual'>('manual')
   const [currentTag, setCurrentTag] = useState<PriceTagItem>(DEFAULT_TAG)
   const [printQueue, setPrintQueue] = useState<PriceTagItem[]>([])
   const [restoredQueueKey, setRestoredQueueKey] = useState<string | null>(null)
   const [previewSide, setPreviewSide] = useState<'front' | 'back'>('front')
   const [printSideMode, setPrintSideMode] = useState<
      'both' | 'front_only' | 'back_only'
   >('both')

   // Состояние режима автогенерации из Excel
   const [batchTags, setBatchTags] = useState<BatchPriceTagItem[]>([])
   const [batchFileName, setBatchFileName] = useState<string>('')
   const [restoredBatchKey, setRestoredBatchKey] = useState<string | null>(null)
   const [conversionMode, setConversionMode] =
      useState<PriceConversionMode>('auto')
   const [batchFilter, setBatchFilter] = useState<
      'all' | 'pending' | 'approved'
   >('all')
   const [batchSearch, setBatchSearch] = useState<string>('')
   const [isUploadingExcel, setIsUploadingExcel] = useState<boolean>(false)
   const [flippedCards, setFlippedCards] = useState<Record<string, boolean>>({})
   const excelInputRef = useRef<HTMLInputElement | null>(null)

   // Восстановление очереди печати из localStorage при загрузке / переключении вкладки
   useEffect(() => {
      if (typeof window === 'undefined') return
      try {
         const raw = localStorage.getItem(queueStorageKey)
         if (raw) {
            const parsed = JSON.parse(raw)
            if (Array.isArray(parsed)) {
               const validItems = parsed.filter(
                  (item): item is PriceTagItem =>
                     Boolean(
                        item &&
                           typeof item === 'object' &&
                           typeof item.id === 'string' &&
                           typeof item.title === 'string'
                     )
               )
               setPrintQueue(validItems)
            } else {
               setPrintQueue([])
            }
         } else {
            setPrintQueue([])
         }
      } catch (err) {
         console.error(
            'Ошибка восстановления очереди печати из localStorage:',
            err
         )
         setPrintQueue([])
      } finally {
         setRestoredQueueKey(queueStorageKey)
      }
   }, [queueStorageKey])

   // Автоматическое сохранение очереди печати в localStorage при изменениях
   useEffect(() => {
      if (
         typeof window === 'undefined' ||
         restoredQueueKey !== queueStorageKey
      ) {
         return
      }
      try {
         if (printQueue.length === 0) {
            localStorage.removeItem(queueStorageKey)
         } else {
            localStorage.setItem(queueStorageKey, JSON.stringify(printQueue))
         }
      } catch (err) {
         console.error(
            'Ошибка сохранения очереди печати в localStorage:',
            err
         )
      }
   }, [printQueue, queueStorageKey, restoredQueueKey])

   // Восстановление пакетной генерации из Excel из localStorage
   useEffect(() => {
      if (typeof window === 'undefined') return
      try {
         const raw = localStorage.getItem(batchStorageKey)
         if (raw) {
            const parsed = JSON.parse(raw)
            if (parsed && Array.isArray(parsed.items)) {
               setBatchTags(parsed.items)
               setBatchFileName(parsed.fileName || '')
               if (parsed.conversionMode) setConversionMode(parsed.conversionMode)
            }
         }
      } catch (err) {
         console.error('Ошибка восстановления пакета ценников:', err)
      } finally {
         setRestoredBatchKey(batchStorageKey)
      }
   }, [batchStorageKey])

   // Автосохранение пакетной генерации из Excel в localStorage
   useEffect(() => {
      if (
         typeof window === 'undefined' ||
         restoredBatchKey !== batchStorageKey
      ) {
         return
      }
      try {
         if (batchTags.length === 0) {
            localStorage.removeItem(batchStorageKey)
         } else {
            localStorage.setItem(
               batchStorageKey,
               JSON.stringify({
                  fileName: batchFileName,
                  conversionMode,
                  items: batchTags,
               })
            )
         }
      } catch (err) {
         console.error('Ошибка сохранения пакета ценников:', err)
      }
   }, [
      batchTags,
      batchFileName,
      conversionMode,
      batchStorageKey,
      restoredBatchKey,
   ])

   // Эффективный лейаут названия с оптическим вертикальным балансом
   const effectiveTitleLayout = useMemo(() => {
      const titleEmoji =
         currentTag.emoji && currentTag.emojiPosition === 'title'
            ? currentTag.emoji
            : ''
      return computeDynamicTitleLayout(
         currentTag.title,
         currentTag.description,
         titleEmoji
      )
   }, [
      currentTag.title,
      currentTag.description,
      currentTag.emoji,
      currentTag.emojiPosition,
   ])

   // Эффективный размер названия (px на базе 1024x614) - строго естественные пропорции (1:1)
   const effectiveTitleFontSize = useMemo(() => {
      return (
         currentTag.titleFontSize ||
         effectiveTitleLayout.fontSize
      )
   }, [currentTag.titleFontSize, effectiveTitleLayout.fontSize])

   const effectiveTitleTopPercent = useMemo(() => {
      return effectiveTitleLayout.dynamicTitleTopPercent
   }, [effectiveTitleLayout.dynamicTitleTopPercent])

   const effectivePriceTopPercent = useMemo(() => {
      return effectiveTitleLayout.dynamicPriceTopPercent
   }, [effectiveTitleLayout.dynamicPriceTopPercent])

   // Эффективный размер цены (px на базе 1024x614)
   const effectivePriceFontSize = useMemo(() => {
      const { mainPrice, isPromoActive } = getEffectivePrices(currentTag)
      return (
         currentTag.priceFontSize ||
         computeDynamicPriceFontSize(mainPrice, isPromoActive)
      )
   }, [
      currentTag.priceFontSize,
      currentTag.price,
      currentTag.promoPrice,
      currentTag.oldPrice,
      currentTag.isPromo,
   ])

   // Эффективный размер веса (px)
   const effectiveWeightFontSize = useMemo(() => {
      return currentTag.weightFontSize || TOPFISH_DEFAULTS.weightFontSize
   }, [currentTag.weightFontSize])

   const previewCardRef = useRef<HTMLDivElement | null>(null)

   // Кешированные изображения для Canvas
   const loadedImagesRef = useRef<{ [url: string]: HTMLImageElement }>({})

   // Получить конфигурацию обработки
   const currentProcConfig = useMemo(() => {
      if (currentTag.processingType !== 'CUSTOM') {
         return PROCESSING_TYPES[currentTag.processingType]
      }
      return {
         code: 'CUSTOM' as any,
         label: 'Свой вид',
         badgeText: currentTag.customProcessingText || 'ТОП',
         colorStart: currentTag.customColorStart || '#2b81b0',
         colorEnd: currentTag.customColorEnd || '#a9e1ff',
         textureUrl: '/textures/xk.jpg',
         description: 'Пользовательский вид обработки',
      }
   }, [currentTag])

   // Вычисляем URL фоновой текстуры
   const activeTextureUrl = useMemo(() => {
      if (currentTag.textureMode === 'custom' && currentTag.customTextureUrl) {
         return currentTag.customTextureUrl
      }
      if (
         currentTag.textureMode === 'solid' ||
         currentTag.textureMode === 'solid_blue'
      ) {
         return ''
      }
      if (currentTag.textureMode === 'auto') {
         return currentProcConfig.textureUrl
      }
      return `/textures/${currentTag.textureMode}.jpg`
   }, [currentTag.textureMode, currentTag.customTextureUrl, currentProcConfig])

   const cleanWeightText = useMemo(() => {
      return formatWeightText(currentTag.weight)
   }, [currentTag.weight])

   // Функция для отрисовки ценника на Canvas
   const drawTagToCanvas = async (
      tag: PriceTagItem,
      targetCanvas: HTMLCanvasElement,
      scale: number = 1,
      sideSafeMarginPx: number = 0
   ): Promise<void> => {
      const ctx = targetCanvas.getContext('2d')
      if (!ctx) return

      // Предзагрузка шрифта Onest перед отрисовкой
      if (typeof document !== 'undefined' && document.fonts) {
         try {
            await Promise.all([
               document.fonts.load('italic 700 80px "Onest"'),
               document.fonts.load('italic 700 240px "Onest"'),
               document.fonts.load('900 156px "Onest"'),
               document.fonts.load('900 250px "Onest"'),
               document.fonts.load('italic 300 24px "Onest"'),
               document.fonts.load('italic 300 36px "Onest"'),
               document.fonts.load('500 24px "Onest"'),
               document.fonts.load('900 82px "Onest"'),
            ])
         } catch (e) {}
      }

      const baseW = 1024
      const baseH = 614
      targetCanvas.width = baseW * scale
      targetCanvas.height = baseH * scale

      ctx.save()
      ctx.scale(scale, scale)

      // 1. Очистка и заливка темного фона по умолчанию (#171d41 - эталонный синий из референса)
      ctx.fillStyle = '#171d41'
      ctx.fillRect(0, 0, baseW, baseH)

      // 2. Отрисовка фоновой текстуры
      const textureUrl =
         tag.textureMode === 'custom' && tag.customTextureUrl
            ? tag.customTextureUrl
            : tag.textureMode === 'solid' || tag.textureMode === 'solid_blue'
              ? ''
              : tag.textureMode === 'auto'
                ? tag.processingType === 'CUSTOM'
                   ? '/textures/xk.jpg'
                   : PROCESSING_TYPES[tag.processingType].textureUrl
                : `/textures/${tag.textureMode}.jpg`

      if (textureUrl) {
         try {
            let img = loadedImagesRef.current[textureUrl]
            if (!img) {
               img = await new Promise<HTMLImageElement>((resolve, reject) => {
                  const i = new Image()
                  i.crossOrigin = 'anonymous'
                  i.onload = () => resolve(i)
                  i.onerror = () => reject()
                  i.src = textureUrl
               })
               loadedImagesRef.current[textureUrl] = img
            }
            ctx.drawImage(img, 0, 0, baseW, baseH)
         } catch (e) {
            ctx.fillStyle = '#171d41'
            ctx.fillRect(0, 0, baseW, baseH)
         }
      }

      // 3. Отрисовка шильдика "Вид обработки" в левом нижнем углу
      const proc =
         tag.processingType === 'CUSTOM'
            ? {
                 badgeText: tag.customProcessingText || 'ТОП',
                 colorStart: tag.customColorStart || '#2b81b0',
                 colorEnd: tag.customColorEnd || '#a9e1ff',
              }
            : PROCESSING_TYPES[tag.processingType]

      const badgeScale = (tag.badgeScale || TOPFISH_DEFAULTS.badgeScale) / 100
      const badgeH = Math.round(148 * badgeScale)
      const badgePaddingX = Math.round(46 * badgeScale)
      ctx.font = `900 ${Math.round(82 * badgeScale)}px "Onest", sans-serif`
      const textMetrics = ctx.measureText(proc.badgeText)
      const badgeW = Math.max(
         Math.round(260 * badgeScale),
         textMetrics.width + badgePaddingX * 2
      )
      const badgeTop = baseH - badgeH
      const radius = Math.round(42 * badgeScale)
      // Шильдик начинается ровно от x=0 (по линии реза); синий вылет 1.5 мм находится слева снаружи в PDF
      const badgeStartX = 0
      const badgeEndX = badgeW

      ctx.save()
      ctx.beginPath()
      ctx.moveTo(badgeStartX, baseH)
      ctx.lineTo(badgeStartX, badgeTop)
      ctx.lineTo(badgeEndX - radius, badgeTop)
      ctx.arcTo(badgeEndX, badgeTop, badgeEndX, badgeTop + radius, radius)
      ctx.lineTo(badgeEndX, baseH)
      ctx.closePath()

      const grad = ctx.createLinearGradient(badgeStartX, 0, badgeEndX, 0)
      grad.addColorStop(0, proc.colorStart)
      grad.addColorStop(1, proc.colorEnd)
      ctx.fillStyle = grad
      ctx.fill()

      ctx.fillStyle = '#151b32'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(
         proc.badgeText,
         badgeStartX + badgeW / 2 - 4,
         badgeTop + badgeH / 2 + 2
      )
      ctx.restore()

      // 4. Отрисовка фирменного логотипа ТопФиш в правом нижнем углу
      if (tag.showLogo) {
         try {
            const logoUrl = '/Logo%20price.png'
            let logoImg = loadedImagesRef.current[logoUrl]
            if (!logoImg) {
               logoImg = await new Promise<HTMLImageElement>(
                  (resolve, reject) => {
                     const i = new Image()
                     i.crossOrigin = 'anonymous'
                     i.onload = () => resolve(i)
                     i.onerror = () => reject()
                     i.src = logoUrl
                  }
               )
               loadedImagesRef.current[logoUrl] = logoImg
            }
            const logoScale =
               (tag.logoScale || TOPFISH_DEFAULTS.logoScale) / 100
            const logoW = Math.round(240 * logoScale)
            const logoH = Math.round((logoW * logoImg.height) / logoImg.width)
            ctx.drawImage(
               logoImg,
               baseW - logoW - 36 - sideSafeMarginPx,
               baseH - logoH - 28,
               logoW,
               logoH
            )
         } catch (e) {
            ctx.save()
            ctx.fillStyle = '#ffffff'
            ctx.font = 'bold 22px serif'
            ctx.textAlign = 'right'
            ctx.fillText('ТОПФИШ', baseW - 40 - sideSafeMarginPx, baseH - 45)
            ctx.font = '12px sans-serif'
            ctx.fillText(
               'КОПЧЕНАЯ РЫБА',
               baseW - 40 - sideSafeMarginPx,
               baseH - 28
            )
            ctx.restore()
         }
      }

      // 5. Отрисовка названия и описания (Сверху слева)
      // Требование 2: шрифт strictly Onest, тоньше заголовок (700 вместо 900),
      // если 1 слово - намного крупнее (динамический размер)
      ctx.save()
      const titleText = (tag.title || '').trim().toUpperCase()
      const descText = (tag.description || '').trim().toUpperCase()
      const titleEmoji =
         tag.emoji && tag.emojiPosition === 'title' ? tag.emoji : ''
      const titleLayout = computeDynamicTitleLayout(
         titleText,
         descText,
         titleEmoji
      )

      let fontSize =
         tag.titleFontSize || titleLayout.fontSize

      const titleOffsetY =
         tag.titleOffsetY !== undefined
            ? tag.titleOffsetY
            : TOPFISH_DEFAULTS.titleOffsetY
      const titleOffsetX =
         tag.titleOffsetX !== undefined
            ? tag.titleOffsetX
            : TOPFISH_DEFAULTS.titleOffsetX
      const fontStyle = tag.isItalic ? 'italic ' : ''
      const baseTitleFont = `${fontStyle}700 ${fontSize}px "Onest", sans-serif`
      const emojiTitleFont = `${Math.round(fontSize * 0.92)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`
      // Вес 700 (Bold) - более изящный и точный, строго Onest
      ctx.font = baseTitleFont
      ctx.fillStyle = '#ffffff'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'top'

      const startX = 48 + titleOffsetX
      let currentY = titleLayout.dynamicTitleY + titleOffsetY
      const lineHeight = fontSize * 1.08

      const lines = titleLayout.lines || []

      lines.forEach((lineTokens) => {
         let x = startX
         lineTokens.forEach((token) => {
            if (token.prefix) {
               ctx.font = baseTitleFont
               ctx.fillText(token.prefix, x, currentY)
               x += ctx.measureText(token.prefix).width
            }
            if (token.text) {
               if (token.isEmoji) {
                  ctx.font = emojiTitleFont
                  const w = ctx.measureText(token.text).width
                  ctx.fillText(token.text, x, currentY + Math.round(fontSize * 0.04))
                  x += w
                  ctx.font = baseTitleFont
               } else {
                  ctx.font = baseTitleFont
                  const w = ctx.measureText(token.text).width
                  ctx.fillText(token.text, x, currentY)
                  if (token.isDesc && tag.underlineDescription) {
                     ctx.save()
                     ctx.fillStyle = '#ffffff'
                     // Линия подчеркивания строго под базовой линией шрифта (вместо 1.05fontSize, улетавшего вниз)
                     const lineY = currentY + Math.round(fontSize * 0.86)
                     const lineThickness = Math.max(3, Math.round(fontSize * 0.052))
                     ctx.fillRect(x, lineY, w, lineThickness)
                     ctx.restore()
                  }
                  x += w
               }
            }
            if (token.suffix) {
               ctx.font = baseTitleFont
               ctx.fillText(token.suffix, x, currentY)
               x += ctx.measureText(token.suffix).width
            }
            ctx.font = baseTitleFont
            x += ctx.measureText(' ').width
         })
         currentY += lineHeight
      })
      ctx.restore()

      // 6. Отрисовка ЦЕНЫ, АКЦИОННОГО БЛОКА И ВЕСА
      ctx.save()
      const {
         isPromoActive,
         mainPrice: priceVal,
         crossedOldPrice: cleanOldPrice,
      } = getEffectivePrices(tag)
      const curr = (tag.currency || '₽').trim()
      const priceEmoji =
         tag.emoji && (tag.emojiPosition || 'price') === 'price'
            ? tag.emoji
            : ''

      let priceSize = tag.priceFontSize
      if (!priceSize) {
         priceSize = computeDynamicPriceFontSize(priceVal, isPromoActive)
      }

      ctx.font = `900 ${priceSize}px "Onest", sans-serif`
      ctx.fillStyle = isPromoActive ? PROMO_CORAL_COLOR : '#ffffff'
      ctx.textBaseline = 'middle'
      ctx.textAlign = 'left'

      const numMetrics = ctx.measureText(priceVal)
      const numW = numMetrics.width

      // Гарантированный зазор между цифрами и символом ₽ (предотвращает наложение крестовины 4 и бара ₽)
      const currencyGap = Math.max(
         14,
         Math.round(priceSize * (isPromoActive ? 0.1 : 0.12))
      )
      const currMetrics = ctx.measureText(curr)
      const currW = currMetrics.width
      const fullPriceW = numW + currencyGap + currW

      // Опциональный смайл слева от цены
      const priceEmojiSize = Math.round(priceSize * 0.48)
      const priceEmojiGap = Math.round(priceSize * 0.08)
      let priceEmojiW = 0
      if (priceEmoji) {
         ctx.save()
         ctx.font = `${priceEmojiSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`
         priceEmojiW = ctx.measureText(priceEmoji).width
         ctx.restore()
      }

      // ВЕС: тонкий шрифт Onest italic 300, серенький, без скобок
      const cleanWeight = formatWeightText(tag.weight)
      const weightFontSize =
         tag.weightFontSize || TOPFISH_DEFAULTS.weightFontSize
      let weightPillW = 0
      const pillH = Math.round(weightFontSize * 1.45)
      if (cleanWeight) {
         ctx.save()
         ctx.font = `italic 300 ${weightFontSize}px "Onest", sans-serif`
         const wMetrics = ctx.measureText(cleanWeight)
         weightPillW = wMetrics.width + Math.round(weightFontSize * 1.05) // горизонтальные отступы
         ctx.restore()
      }

      const drawWeightPill = (wx: number, wy: number) => {
         const weightBrightness =
            tag.weightBrightness !== undefined
               ? tag.weightBrightness
               : TOPFISH_DEFAULTS.weightBrightness
         const weightStyles = getWeightColors(weightBrightness, false)

         ctx.save()
         ctx.font = `italic ${weightStyles.fontWeight} ${weightFontSize}px "Onest", sans-serif`
         ctx.fillStyle = weightStyles.color
         ctx.textAlign = 'center'
         ctx.textBaseline = 'middle'

         const pillRadius = Math.round(pillH / 2)
         ctx.beginPath()
         ctx.strokeStyle = weightStyles.borderColor
         ctx.lineWidth = (tag.weightBrightness ?? 90) >= 80 ? 1.5 : 1
         if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(wx, wy - pillH / 2, weightPillW, pillH, pillRadius)
         } else {
            ctx.rect(wx, wy - pillH / 2, weightPillW, pillH)
         }
         ctx.stroke()
         ctx.fillText(cleanWeight, wx + weightPillW / 2, wy + 1)
         ctx.restore()
      }

      const priceOffsetX =
         tag.priceOffsetX !== undefined
            ? tag.priceOffsetX
            : TOPFISH_DEFAULTS.priceOffsetX
      const priceOffsetY =
         tag.priceOffsetY !== undefined
            ? tag.priceOffsetY
            : TOPFISH_DEFAULTS.priceOffsetY
      const basePriceY = titleLayout.dynamicPriceY || 340

      if (isPromoActive) {
         // Акционный блок справа от цены:
         // Сверху — зачеркнутая старая цена; снизу — красная стрелка вниз + граммовка
         const oldPriceSize = computePromoOldPriceFontSize(
            cleanOldPrice,
            priceSize
         )
         let oldTotalW = 0
         let oldNumW = 0
         let oldCurrGap = 0
         if (cleanOldPrice) {
            ctx.save()
            ctx.font = `italic 700 ${oldPriceSize}px "Onest", sans-serif`
            oldNumW = ctx.measureText(cleanOldPrice).width
            oldCurrGap = Math.max(5, Math.round(oldPriceSize * 0.1))
            const oldCurrW = ctx.measureText(curr).width
            oldTotalW = oldNumW + oldCurrGap + oldCurrW
            ctx.restore()
         }

         const arrowW = Math.round(oldPriceSize * 0.56)
         const arrowH = Math.round(oldPriceSize * 0.86)
         const arrowWeightGap = 12
         const bottomRowW =
            arrowW + (cleanWeight ? arrowWeightGap + weightPillW : 0)
         const rightColW = Math.max(oldTotalW, bottomRowW)
         const gapBeforeRightCol = 20

         const totalGroupW =
            (priceEmoji ? priceEmojiW + priceEmojiGap : 0) +
            fullPriceW +
            gapBeforeRightCol +
            rightColW
         const rightMargin = 26 + sideSafeMarginPx
         const baseGroupStartX = Math.max(20, baseW - totalGroupW - rightMargin)
         const groupStartX = baseGroupStartX + priceOffsetX
         let priceY = basePriceY + priceOffsetY

         const priceHalfH = Math.round(priceSize * 0.38)
         if (groupStartX < badgeEndX + 24) {
            const maxSafePriceY = badgeTop - 14 - priceHalfH
            if (priceY > maxSafePriceY) {
               priceY = maxSafePriceY
            }
         }

         let cursorX = groupStartX
         if (priceEmoji) {
            ctx.save()
            ctx.font = `${priceEmojiSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`
            ctx.fillText(priceEmoji, cursorX, priceY)
            ctx.restore()
            cursorX += priceEmojiW + priceEmojiGap
         }

         // Главная акционная цена (кораллово-красная)
         ctx.font = `900 ${priceSize}px "Onest", sans-serif`
         ctx.fillStyle = PROMO_CORAL_COLOR
         ctx.fillText(priceVal, cursorX, priceY)
         ctx.fillText(curr, cursorX + numW + currencyGap, priceY)

         // Правый стек: старая цена (зачёркнутая) + стрелка вниз + граммовка
         const extraWeightX =
            tag.weightOffsetX !== undefined
               ? tag.weightOffsetX - TOPFISH_DEFAULTS.weightOffsetX
               : 0
         const extraWeightY =
            tag.weightOffsetY !== undefined
               ? tag.weightOffsetY - TOPFISH_DEFAULTS.weightOffsetY
               : 0

         const colX = cursorX + fullPriceW + gapBeforeRightCol + extraWeightX
         const colRowGap = 12
         const oldRowH = cleanOldPrice ? Math.round(oldPriceSize * 0.92) : 0
         const botRowH = Math.max(arrowH, cleanWeight ? pillH : 0)
         const colTotalH =
            oldRowH + (cleanOldPrice ? colRowGap : 0) + botRowH
         const colTopY = priceY - colTotalH / 2 + extraWeightY

         if (cleanOldPrice) {
            const oldX = colX + (rightColW - oldTotalW) / 2
            const oldY = colTopY + oldRowH / 2
            ctx.save()
            ctx.font = `italic 700 ${oldPriceSize}px "Onest", sans-serif`
            ctx.fillStyle = PROMO_OLD_PRICE_COLOR
            ctx.textAlign = 'left'
            ctx.textBaseline = 'middle'
            ctx.fillText(cleanOldPrice, oldX, oldY)
            ctx.fillText(curr, oldX + oldNumW + oldCurrGap, oldY)

            // Диагональное перечёркивание снизу-слева направо-вверх
            ctx.strokeStyle = PROMO_OLD_PRICE_COLOR
            ctx.lineWidth = Math.max(2.5, Math.round(oldPriceSize * 0.08))
            ctx.lineCap = 'round'
            ctx.beginPath()
            ctx.moveTo(oldX - 4, oldY + oldPriceSize * 0.28)
            ctx.lineTo(oldX + oldTotalW + 4, oldY - oldPriceSize * 0.34)
            ctx.stroke()
            ctx.restore()
         }

         const botCenterY =
            colTopY + (cleanOldPrice ? oldRowH + colRowGap : 0) + botRowH / 2
         const botStartX = colX + (rightColW - bottomRowW) / 2

         // Кораллово-красная стрелка вниз
         const arrowCenterX = botStartX + arrowW / 2
         const arrowStroke = Math.max(4, Math.round(arrowW * 0.23))
         const arrowTopY = botCenterY - arrowH / 2 + arrowStroke / 2
         const arrowBotY = botCenterY + arrowH / 2 - arrowStroke / 2
         ctx.save()
         ctx.strokeStyle = PROMO_CORAL_COLOR
         ctx.lineWidth = arrowStroke
         ctx.lineCap = 'round'
         ctx.lineJoin = 'round'
         ctx.beginPath()
         ctx.moveTo(arrowCenterX, arrowTopY)
         ctx.lineTo(arrowCenterX, arrowBotY)
         ctx.moveTo(
            arrowCenterX - arrowW / 2 + arrowStroke / 2,
            arrowBotY - arrowW * 0.44
         )
         ctx.lineTo(arrowCenterX, arrowBotY)
         ctx.lineTo(
            arrowCenterX + arrowW / 2 - arrowStroke / 2,
            arrowBotY - arrowW * 0.44
         )
         ctx.stroke()
         ctx.restore()

         if (cleanWeight) {
            drawWeightPill(botStartX + arrowW + arrowWeightGap, botCenterY)
         }
      } else {
         // Стандартный режим цены
         const totalGroupW =
            (priceEmoji ? priceEmojiW + priceEmojiGap : 0) +
            fullPriceW +
            (cleanWeight ? weightPillW + 24 : 0)
         const rightMargin = (cleanWeight ? 14 : 36) + sideSafeMarginPx
         const baseGroupStartX = Math.max(20, baseW - totalGroupW - rightMargin)
         const groupStartX = baseGroupStartX + priceOffsetX
         let priceY = basePriceY + priceOffsetY

         // Гарантированная защита от наложения цены на плашку обработки (Х/К, Г/К, С/С, ВЯЛ)
         const priceHalfH = Math.round(priceSize * 0.38)
         if (groupStartX < badgeEndX + 24) {
            const maxSafePriceY = badgeTop - 14 - priceHalfH
            if (priceY > maxSafePriceY) {
               priceY = maxSafePriceY
            }
         }

         let cursorX = groupStartX
         if (priceEmoji) {
            ctx.save()
            ctx.font = `${priceEmojiSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`
            ctx.fillText(priceEmoji, cursorX, priceY)
            ctx.restore()
            cursorX += priceEmojiW + priceEmojiGap
         }

         // Отрисовка цифр
         ctx.font = `900 ${priceSize}px "Onest", sans-serif`
         ctx.fillStyle = '#ffffff'
         ctx.fillText(priceVal, cursorX, priceY)

         // Отрисовка символа валюты с четким отступом
         ctx.fillText(curr, cursorX + numW + currencyGap, priceY)

         // 7. Отрисовка ВЕСА (справа от цены сверху - тонкая серенькая капсула)
         if (cleanWeight) {
            const weightOffsetX =
               tag.weightOffsetX !== undefined
                  ? tag.weightOffsetX
                  : TOPFISH_DEFAULTS.weightOffsetX
            const weightOffsetY =
               tag.weightOffsetY !== undefined
                  ? tag.weightOffsetY
                  : TOPFISH_DEFAULTS.weightOffsetY
            const weightX = cursorX + fullPriceW + 22 + weightOffsetX
            const weightY = priceY - priceSize * 0.28 + weightOffsetY
            drawWeightPill(weightX, weightY)
         }
      }

      ctx.restore()
      ctx.restore() // scale pop
   }

   // Экспорт в PDF со строгим физическим размером 10см х 6см (сетка на листах А4)
   const handleExportPDF = async (tagsToExport?: PriceTagItem[]) => {
      const targetTags =
         tagsToExport && tagsToExport.length > 0
            ? tagsToExport
            : printQueue.length > 0
              ? printQueue
              : [currentTag]

      const toastId = toast.loading(
         `Формирование PDF (${targetTags.length} ценн., режим: ${
            printSideMode === 'both'
               ? '2-сторонний'
               : printSideMode === 'back_only'
                 ? 'только коды'
                 : 'только лицо'
         })...`
      )
      try {
         const blob = await generatePriceTagsPdf(
            targetTags,
            drawTagToCanvas,
            drawTagBackToCanvas,
            printSideMode
         )
         const url = URL.createObjectURL(blob)
         const a = document.createElement('a')
         a.href = url
         a.download = `TopFish_Ценники_10x6см_${new Date().toISOString().slice(0, 10)}.pdf`
         document.body.appendChild(a)
         a.click()
         document.body.removeChild(a)
         URL.revokeObjectURL(url)
         toast.dismiss(toastId)
         toast.success(
            printSideMode === 'both'
               ? 'PDF скачан! (2-сторонняя печать: лицо + зеркальный оборот с кодами весов)'
               : printSideMode === 'back_only'
                 ? 'PDF скачан! (Только оборотные коды для весов)'
                 : 'PDF скачан! (Строгий размер: 10×6 см, 8 шт на А4)'
         )
      } catch (err) {
         console.error(err)
         toast.dismiss(toastId)
         toast.error('Не удалось создать PDF документ')
      }
   }

   // Добавление текущего ценника в очередь печати
   const handleAddToQueue = () => {
      const newItem: PriceTagItem = {
         ...currentTag,
         id: `tag_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      }
      setPrintQueue((prev) => [...prev, newItem])
      toast.success(
         `Ценник «${currentTag.title}» добавлен в очередь на печать!`
      )
   }

   // Удаление ценника из очереди
   const handleRemoveFromQueue = (id: string) => {
      setPrintQueue((prev) => prev.filter((t) => t.id !== id))
   }

   // Загрузка ценника из очереди в редактор
   const handleLoadFromQueue = (tag: PriceTagItem) => {
      setCurrentTag({ ...tag })
      toast.success(`Ценник «${tag.title}» загружен в редактор`)
   }

   // Загрузка своего фона
   const handleUploadCustomTexture = (
      e: React.ChangeEvent<HTMLInputElement>
   ) => {
      const file = e.target.files?.[0]
      if (!file) return

      if (!file.type.startsWith('image/')) {
         toast.error('Пожалуйста, выберите файл изображения')
         return
      }

      const reader = new FileReader()
      reader.onload = (event) => {
         const dataUrl = event.target?.result as string
         setCurrentTag((prev) => ({
            ...prev,
            textureMode: 'custom',
            customTextureUrl: dataUrl,
         }))
         toast.success('Пользовательский фон успешно загружен!')
      }
      reader.readAsDataURL(file)
   }

   // === ОБРАБОТЧИКИ АВТОГЕНЕРАЦИИ ПО EXCEL ===
   const handleExcelFileUpload = async (file: File) => {
      const ext = file.name.split('.').pop()?.toLowerCase()
      if (!ext || !['xlsx', 'xls', 'csv'].includes(ext)) {
         toast.error('Поддерживаются только файлы Excel (.xlsx, .xls, .csv)')
         return
      }

      const toastId = toast.loading(`Читаем «${file.name}»...`)
      try {
         setIsUploadingExcel(true)
         const formData = new FormData()
         formData.append('file', file)
         formData.append('fileName', file.name)

         const res = await api.post('/api/price-tags/parse-excel', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
         })

         const parsedItems = Array.isArray(res.data?.items) ? res.data.items : []
         const now = Date.now()
         const mapped: BatchPriceTagItem[] = parsedItems.map(
            (item: any, idx: number) => {
               const packGrams = item.packGrams ?? null
               const rawPrice = Number(item.rawPrice) || 0
               const smartAuto = packGrams
                  ? String(item.priceRaw ?? rawPrice)
                  : String(item.priceAuto ?? item.price ?? '0')
               const div10 = String(item.priceDiv10 ?? item.price ?? '0')
               const rawStr = String(item.priceRaw ?? rawPrice)
               return {
                  id: `excel_${now}_${idx}`,
                  rowNumber: item.rowNumber,
                  rawName: item.rawName || item.title || '',
                  title: String(item.title || '').toUpperCase(),
                  description: String(item.description || '').toUpperCase(),
                  weight: computeBatchDisplayWeight(packGrams, conversionMode),
                  rawPrice,
                  packGrams,
                  priceAuto: smartAuto,
                  priceDiv10: div10,
                  priceRaw: rawStr,
                  price: computeBatchDisplayPrice(
                     rawPrice,
                     smartAuto,
                     div10,
                     rawStr,
                     conversionMode
                  ),
                  currency: '₽',
                  processingType: (['XK', 'GK', 'SS', 'VYAL'].includes(
                     item.processingType
                  )
                     ? item.processingType
                     : 'XK') as 'XK' | 'GK' | 'SS' | 'VYAL',
                  textureMode: 'auto',
                  isItalic: true,
                  underlineDescription: true,
                  showLogo: true,
                  productCode: String(item.productCode || ''),
                  titleFontSize: 0,
                  titleOffsetY: TOPFISH_DEFAULTS.titleOffsetY,
                  titleOffsetX: TOPFISH_DEFAULTS.titleOffsetX,
                  priceFontSize: 0,
                  priceOffsetY: TOPFISH_DEFAULTS.priceOffsetY,
                  priceOffsetX: TOPFISH_DEFAULTS.priceOffsetX,
                  weightFontSize: TOPFISH_DEFAULTS.weightFontSize,
                  weightOffsetY: TOPFISH_DEFAULTS.weightOffsetY,
                  weightOffsetX: TOPFISH_DEFAULTS.weightOffsetX,
                  weightBrightness: TOPFISH_DEFAULTS.weightBrightness,
                  badgeScale: TOPFISH_DEFAULTS.badgeScale,
                  logoScale: TOPFISH_DEFAULTS.logoScale,
                  priceManuallyEdited: false,
                  approved: false,
               }
            }
         )

         setBatchTags(mapped)
         setBatchFileName(file.name)
         setBatchFilter('all')
         setBatchSearch('')
         setFlippedCards({})
         setActiveMode('excel')
         toast.dismiss(toastId)
         toast.success(
            `Сформировано ${mapped.length} ценников из файла «${file.name}»`
         )
      } catch (err: any) {
         console.error('Ошибка загрузки Excel:', err)
         toast.dismiss(toastId)
         toast.error(
            err?.response?.data?.error || 'Не удалось обработать Excel файл'
         )
      } finally {
         setIsUploadingExcel(false)
         if (excelInputRef.current) excelInputRef.current.value = ''
      }
   }

   const handleConversionModeChange = (nextMode: PriceConversionMode) => {
      setConversionMode(nextMode)
      setBatchTags((prev) =>
         prev.map((tag) => {
            const smartAuto = tag.packGrams
               ? String(tag.priceRaw ?? tag.rawPrice)
               : String(tag.priceDiv10 ?? tag.priceAuto)
            return {
               ...tag,
               weight: computeBatchDisplayWeight(tag.packGrams, nextMode),
               priceManuallyEdited: false,
               priceAuto: smartAuto,
               price: computeBatchDisplayPrice(
                  tag.rawPrice,
                  smartAuto,
                  tag.priceDiv10,
                  tag.priceRaw,
                  nextMode
               ),
            }
         })
      )
   }

   const updateBatchTag = (id: string, patch: Partial<BatchPriceTagItem>) => {
      setBatchTags((prev) =>
         prev.map((tag) => (tag.id === id ? { ...tag, ...patch } : tag))
      )
   }

   const removeBatchTag = (id: string) => {
      setBatchTags((prev) => prev.filter((t) => t.id !== id))
   }

   const batchApprovedCount = useMemo(
      () => batchTags.filter((t) => t.approved).length,
      [batchTags]
   )

   const filteredBatchTags = useMemo(() => {
      const q = batchSearch.trim().toLowerCase()
      return batchTags.filter((t) => {
         if (batchFilter === 'approved' && !t.approved) return false
         if (batchFilter === 'pending' && t.approved) return false
         if (q) {
            const haystack =
               `${t.title} ${t.description} ${t.rawName} ${t.productCode || ''}`.toLowerCase()
            if (!haystack.includes(q)) return false
         }
         return true
      })
   }, [batchTags, batchFilter, batchSearch])

   const handleApproveFiltered = (approvedValue: boolean) => {
      const visibleIds = new Set(filteredBatchTags.map((t) => t.id))
      setBatchTags((prev) =>
         prev.map((t) =>
            visibleIds.has(t.id) ? { ...t, approved: approvedValue } : t
         )
      )
      toast.success(
         approvedValue
            ? `Утверждено позиций: ${visibleIds.size}`
            : `Снято утверждение с ${visibleIds.size} позиций`
      )
   }

   const handleDownloadBatchPdf = async (onlyApproved: boolean) => {
      const targets = onlyApproved
         ? batchTags.filter((t) => t.approved)
         : batchTags
      if (targets.length === 0) {
         toast.error(
            onlyApproved
               ? 'Нет утверждённых ценников! Утвердите нужные позиции или нажмите «Утвердить все».'
               : 'Список ценников пуст'
         )
         return
      }
      await handleExportPDF(targets)
   }

   const handleSendBatchToQueue = (onlyApproved: boolean) => {
      const targets = onlyApproved
         ? batchTags.filter((t) => t.approved)
         : batchTags
      if (targets.length === 0) {
         toast.error('Нет утверждённых ценников для добавления в очередь')
         return
      }
      const cloned: PriceTagItem[] = targets.map((t, i) => ({
         ...t,
         id: `tag_${Date.now()}_${i}`,
      }))
      setPrintQueue((prev) => [...prev, ...cloned])
      toast.success(`Добавлено в очередь печати: ${cloned.length} шт.`)
   }

   const handleOpenBatchItemInEditor = (tag: BatchPriceTagItem) => {
      setCurrentTag({ ...tag })
      setActiveMode('manual')
      toast.success(`«${tag.title}» открыт в детальном редакторе`)
   }

   return (
      <div className='space-y-4'>
         {/* Основной экранный интерфейс (скрывается при физической печати) */}
         <div className='space-y-4 print:hidden print-screen-content'>
            {/* Верхний компактный заголовок с переключением режимов */}
            <div className='bg-white rounded-2xl px-4 py-3 border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3'>
               <div className='flex items-center gap-3'>
                  <div className='w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-600 via-teal-600 to-indigo-600 text-white flex items-center justify-center shadow-sm shadow-teal-500/20 shrink-0'>
                     <Tag className='w-4 h-4' />
                  </div>
                  <div>
                     <h2 className='text-base sm:text-lg font-black text-slate-900 tracking-tight font-sans leading-tight'>
                        Генератор ценников
                     </h2>
                     <p className='text-[11px] text-slate-400 leading-tight'>
                        10×6 см • А4 (8 шт) • Двусторонний PDF с кодами весов
                     </p>
                  </div>
               </div>

               <div className='inline-flex items-center rounded-xl p-1 bg-slate-100 border border-slate-200'>
                  <button
                     type='button'
                     onClick={() => setActiveMode('manual')}
                     className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                        activeMode === 'manual'
                           ? 'bg-slate-900 text-white shadow-xs'
                           : 'text-slate-600 hover:text-slate-900'
                     }`}
                  >
                     <Sliders className='w-3.5 h-3.5' />
                     <span>Ручной редактор</span>
                     {printQueue.length > 0 && (
                        <span
                           className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                              activeMode === 'manual'
                                 ? 'bg-teal-500 text-white'
                                 : 'bg-slate-200 text-slate-700'
                           }`}
                        >
                           {printQueue.length}
                        </span>
                     )}
                  </button>
                  <button
                     type='button'
                     onClick={() => setActiveMode('excel')}
                     className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                        activeMode === 'excel'
                           ? 'bg-slate-900 text-white shadow-xs'
                           : 'text-slate-600 hover:text-slate-900'
                     }`}
                  >
                     <FileSpreadsheet className='w-3.5 h-3.5' />
                     <span>Авто по Excel</span>
                     {batchTags.length > 0 && (
                        <span
                           className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                              activeMode === 'excel'
                                 ? 'bg-teal-500 text-white'
                                 : 'bg-slate-200 text-slate-700'
                           }`}
                        >
                           {batchApprovedCount}/{batchTags.length}
                        </span>
                     )}
                  </button>
               </div>
            </div>

            {/* === РЕЖИМ 1: УЗКИЙ КОМПАКТНЫЙ ИНТЕРФЕЙС АВТОГЕНЕРАЦИИ ИЗ EXCEL === */}
            {activeMode === 'excel' && (
               <div className='space-y-3'>
                  <input
                     ref={excelInputRef}
                     type='file'
                     accept='.xlsx,.xls,.csv'
                     onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) handleExcelFileUpload(file)
                     }}
                     className='hidden'
                  />

                  {/* Компактная панель управления файлом, пересчётом и PDF */}
                  <div className='bg-white rounded-2xl p-3 border border-slate-200/80 shadow-xs space-y-2.5'>
                     <div className='flex flex-wrap items-center justify-between gap-2'>
                        <div className='flex flex-wrap items-center gap-2'>
                           <button
                              type='button'
                              disabled={isUploadingExcel}
                              onClick={() => excelInputRef.current?.click()}
                              className='px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs'
                           >
                              <Upload className='w-3.5 h-3.5' />
                              <span>
                                 {batchTags.length > 0
                                    ? 'Другой Excel'
                                    : 'Загрузить Excel'}
                              </span>
                           </button>

                           {batchFileName && (
                              <span className='inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-700 max-w-[210px] truncate'>
                                 <FileSpreadsheet className='w-3.5 h-3.5 text-emerald-600 shrink-0' />
                                 <span className='truncate'>{batchFileName}</span>
                              </span>
                           )}

                           <span className='inline-flex items-center px-2 py-1 rounded-lg bg-sky-50 border border-sky-200 text-[10px] font-extrabold text-sky-800'>
                              Весовая → 100г (÷10) • Фасовка → вес/цена из названия
                           </span>

                           {batchTags.length > 0 && (
                              <span className='text-[11px] font-bold text-slate-500'>
                                 Утверждено:{' '}
                                 <span className='text-emerald-700 font-black'>
                                    {batchApprovedCount}
                                 </span>{' '}
                                 / {batchTags.length}
                              </span>
                           )}
                        </div>

                        <div className='flex flex-wrap items-center gap-1.5'>
                           <select
                              value={conversionMode}
                              onChange={(e) =>
                                 handleConversionModeChange(
                                    e.target.value as PriceConversionMode
                                 )
                              }
                              className='bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-700 focus:outline-teal-500 cursor-pointer'
                              title='Правило расчёта цены и веса по файлу'
                           >
                              <option value='auto'>
                                 Умный: фасовка (200г/250г) как в файле, весовая ÷10 (100г)
                              </option>
                              <option value='div10'>Все ÷10 (строго 100г)</option>
                              <option value='raw'>Без деления (как в файле)</option>
                           </select>

                           <select
                              value={printSideMode}
                              onChange={(e) =>
                                 setPrintSideMode(e.target.value as any)
                              }
                              className='bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-700 focus:outline-teal-500 cursor-pointer'
                           >
                              <option value='both'>
                                 PDF: Лицо + Оборот (коды)
                              </option>
                              <option value='front_only'>PDF: Только лицо</option>
                              <option value='back_only'>
                                 PDF: Только коды весов
                              </option>
                           </select>

                           {batchTags.length > 0 && (
                              <button
                                 type='button'
                                 onClick={() => handleDownloadBatchPdf(true)}
                                 className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer ${
                                    batchApprovedCount > 0
                                       ? 'bg-rose-600 hover:bg-rose-700 text-white'
                                       : 'bg-slate-200 text-slate-500 hover:bg-slate-300'
                                 }`}
                                 title='Скачать PDF с утверждёнными ценниками (10×6 см, 8 шт на А4)'
                              >
                                 <FileText className='w-3.5 h-3.5' />
                                 <span>
                                    Скачать PDF ({batchApprovedCount})
                                 </span>
                              </button>
                           )}
                        </div>
                     </div>

                     {batchTags.length > 0 && (
                        <div className='flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100'>
                           <div className='flex flex-wrap items-center gap-1.5'>
                              <div className='relative'>
                                 <Search className='w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2' />
                                 <input
                                    type='text'
                                    value={batchSearch}
                                    onChange={(e) =>
                                       setBatchSearch(e.target.value)
                                    }
                                    placeholder='Поиск или код...'
                                    className='pl-7 pr-6 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-800 w-44 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white'
                                 />
                                 {batchSearch && (
                                    <button
                                       type='button'
                                       onClick={() => setBatchSearch('')}
                                       className='absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer'
                                    >
                                       <X className='w-3 h-3' />
                                    </button>
                                 )}
                              </div>

                              <div className='inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-bold'>
                                 {(
                                    [
                                       {
                                          id: 'all',
                                          label: `Все (${batchTags.length})`,
                                       },
                                       {
                                          id: 'pending',
                                          label: `На проверке (${batchTags.length - batchApprovedCount})`,
                                       },
                                       {
                                          id: 'approved',
                                          label: `Утвержд. (${batchApprovedCount})`,
                                       },
                                    ] as const
                                 ).map((f) => (
                                    <button
                                       key={f.id}
                                       type='button'
                                       onClick={() => setBatchFilter(f.id)}
                                       className={`px-2 py-0.5 rounded-md transition cursor-pointer ${
                                          batchFilter === f.id
                                             ? 'bg-white text-slate-900 shadow-2xs'
                                             : 'text-slate-500 hover:text-slate-800'
                                       }`}
                                    >
                                       {f.label}
                                    </button>
                                 ))}
                              </div>
                           </div>

                           <div className='flex flex-wrap items-center gap-1.5'>
                              <button
                                 type='button'
                                 onClick={() => handleApproveFiltered(true)}
                                 className='px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-bold transition flex items-center gap-1 cursor-pointer'
                              >
                                 <Check className='w-3 h-3' />
                                 <span>Утвердить все</span>
                              </button>
                              <button
                                 type='button'
                                 onClick={() => handleApproveFiltered(false)}
                                 className='px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-bold transition cursor-pointer'
                              >
                                 Снять все
                              </button>
                              <button
                                 type='button'
                                 onClick={() => handleSendBatchToQueue(true)}
                                 className='px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 border border-teal-200 text-[11px] font-bold transition cursor-pointer'
                                 title='Добавить утверждённые в очередь печати (для Word или печати из браузера)'
                              >
                                 В очередь ({batchApprovedCount})
                              </button>
                              <button
                                 type='button'
                                 onClick={() => {
                                    setBatchTags([])
                                    setBatchFileName('')
                                 }}
                                 className='px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-[11px] font-bold transition cursor-pointer'
                                 title='Очистить список'
                              >
                                 <Trash2 className='w-3.5 h-3.5' />
                              </button>
                           </div>
                        </div>
                     )}
                  </div>

                  {/* Область загрузки Excel (если список пуст) */}
                  {batchTags.length === 0 ? (
                     <div
                        onDragOver={(e) => {
                           e.preventDefault()
                        }}
                        onDrop={(e) => {
                           e.preventDefault()
                           const file = e.dataTransfer.files?.[0]
                           if (file) handleExcelFileUpload(file)
                        }}
                        onClick={() => excelInputRef.current?.click()}
                        className='bg-white rounded-2xl border-2 border-dashed border-slate-300 hover:border-teal-500 hover:bg-teal-50/30 transition p-8 text-center cursor-pointer'
                     >
                        <div className='w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center mx-auto mb-3'>
                           <FileSpreadsheet className='w-6 h-6' />
                        </div>
                        <h3 className='text-sm font-black text-slate-900'>
                           Перетащите Excel прайс или нажмите для выбора файла
                        </h3>
                        <p className='text-xs text-slate-500 mt-1 max-w-lg mx-auto'>
                           Цена берётся из 3-го столбика: если в названии есть
                           фасовка (например{' '}
                           <span className='font-bold text-slate-700'>
                              200гр / 250гр
                           </span>
                           ) — ставятся её вес и цена, для остальной весовой рыбы —{' '}
                           <span className='font-bold text-slate-700'>100г</span>{' '}
                           с ценой ÷ 10.
                        </p>
                     </div>
                  ) : filteredBatchTags.length === 0 ? (
                     <div className='bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400'>
                        По текущему фильтру ценники не найдены
                     </div>
                  ) : (
                     /* СЕТКА ЦЕННИКОВ ПО 4 В РЯД С МИНИ-ВИДЖЕТАМИ */
                     <div className='grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5'>
                        {filteredBatchTags.map((tag) => {
                           const isFlipped = Boolean(flippedCards[tag.id])
                           return (
                              <div
                                 key={tag.id}
                                 className={`rounded-2xl border transition flex flex-col justify-between overflow-hidden ${
                                    tag.approved
                                       ? 'border-emerald-400 bg-emerald-50/40 ring-1 ring-emerald-400/50 shadow-xs'
                                       : 'border-slate-200 bg-white hover:border-slate-300 shadow-2xs'
                                 }`}
                              >
                                 {/* Превью ценника (лицо / оборот с кодом весов) */}
                                 <div className='relative'>
                                    <PriceTagMiniPreview
                                       tag={tag}
                                       side={isFlipped ? 'back' : 'front'}
                                    />

                                    {tag.approved && (
                                       <span className='absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-black flex items-center gap-0.5 shadow-xs'>
                                          <Check className='w-2.5 h-2.5' />
                                          OK
                                       </span>
                                    )}
                                 </div>

                                 {/* МИНИ-ВИДЖЕТ ПОД ЦЕННИКОМ */}
                                 <div className='p-2.5 space-y-2 text-xs'>
                                    {/* Название + (описание) */}
                                    <div className='space-y-1'>
                                       <input
                                          type='text'
                                          value={tag.title}
                                          onChange={(e) =>
                                             updateBatchTag(tag.id, {
                                                title: e.target.value.toUpperCase(),
                                             })
                                          }
                                          className='w-full px-2 py-1 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-teal-500 focus:outline-none text-xs font-bold text-slate-900 uppercase truncate'
                                          title={tag.rawName}
                                       />

                                       <input
                                          type='text'
                                          value={tag.description}
                                          onChange={(e) =>
                                             updateBatchTag(tag.id, {
                                                description:
                                                   e.target.value.toUpperCase(),
                                             })
                                          }
                                          placeholder='Описание (в скобках)'
                                          className='w-full px-2 py-1 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-teal-500 focus:outline-none text-[11px] font-semibold text-slate-700 uppercase'
                                       />

                                       <div className='flex items-center justify-between text-[10px] text-slate-400 leading-none'>
                                          <span className='truncate'>
                                             Файл: {tag.rawPrice}₽
                                             {tag.packGrams
                                                ? ` (${tag.packGrams}г)`
                                                : '/кг'}
                                          </span>
                                          <button
                                             type='button'
                                             onClick={() =>
                                                setFlippedCards((prev) => ({
                                                   ...prev,
                                                   [tag.id]: !prev[tag.id],
                                                }))
                                             }
                                             className='inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-[10px] cursor-pointer shrink-0'
                                             title='Перевернуть: лицо / оборот (код весов)'
                                          >
                                             <RotateCw className='w-2.5 h-2.5' />
                                             <span>
                                                {isFlipped ? 'Лицо' : 'Оборот'}
                                             </span>
                                          </button>
                                       </div>
                                    </div>

                                    {/* Цена, Вес и Код весов рядом */}
                                    <div className='grid grid-cols-3 gap-1.5'>
                                       <div>
                                          <label className='block text-[10px] font-bold text-slate-400 uppercase leading-none mb-1'>
                                             Цена
                                          </label>
                                          <div className='relative'>
                                             <input
                                                type='text'
                                                inputMode='decimal'
                                                value={tag.price}
                                                onChange={(e) =>
                                                   updateBatchTag(tag.id, {
                                                      price: e.target.value,
                                                      priceManuallyEdited: true,
                                                   })
                                                }
                                                className='w-full pl-2 pr-4 py-1 rounded-lg border border-slate-200 bg-white focus:border-teal-500 focus:outline-none text-xs font-black text-slate-900'
                                             />
                                             <span className='absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400 pointer-events-none'>
                                                ₽
                                             </span>
                                          </div>
                                       </div>

                                       <div>
                                          <label className='block text-[10px] font-bold text-slate-400 uppercase leading-none mb-1'>
                                             Вес
                                          </label>
                                          <input
                                             type='text'
                                             value={tag.weight}
                                             onChange={(e) =>
                                                updateBatchTag(tag.id, {
                                                   weight: e.target.value,
                                                })
                                             }
                                             placeholder='100г'
                                             className='w-full px-1.5 py-1 rounded-lg border border-slate-200 bg-white focus:border-teal-500 focus:outline-none text-xs font-bold text-slate-700 text-center'
                                          />
                                       </div>

                                       <div>
                                          <label className='block text-[10px] font-bold text-slate-400 uppercase leading-none mb-1'>
                                             Код весов
                                          </label>
                                          <input
                                             type='text'
                                             value={tag.productCode || ''}
                                             onChange={(e) =>
                                                updateBatchTag(tag.id, {
                                                   productCode: e.target.value,
                                                })
                                             }
                                             placeholder='PLU'
                                             className='w-full px-1.5 py-1 rounded-lg border border-slate-200 bg-white focus:border-teal-500 focus:outline-none text-xs font-mono font-bold text-teal-800'
                                          />
                                       </div>
                                    </div>

                                    {/* Акция (снижение цены) и смайл */}
                                    <div className='flex items-center gap-1.5'>
                                       <button
                                          type='button'
                                          onClick={() =>
                                             updateBatchTag(tag.id, {
                                                isPromo: !tag.isPromo,
                                             })
                                          }
                                          className={`px-2 py-1 rounded-lg text-[10px] font-extrabold border transition cursor-pointer shrink-0 ${
                                             tag.isPromo
                                                ? 'bg-[#FF4E3A]/10 text-[#FF4E3A] border-[#FF4E3A]/50'
                                                : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                                          }`}
                                          title='Включить режим снижения цены (акция)'
                                       >
                                          ↓ Акция
                                       </button>

                                       {tag.isPromo && (
                                          <div className='relative flex-1 min-w-0'>
                                             <input
                                                type='text'
                                                inputMode='decimal'
                                                value={tag.promoPrice || ''}
                                                onChange={(e) =>
                                                   updateBatchTag(tag.id, {
                                                      promoPrice: e.target.value,
                                                   })
                                                }
                                                placeholder='Новая'
                                                className='w-full pl-2 pr-4 py-1 rounded-lg border border-[#FF4E3A]/50 bg-white focus:border-[#FF4E3A] focus:outline-none text-[11px] font-black text-[#FF4E3A]'
                                                title='Новая акционная цена'
                                             />
                                             <span className='absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-[#FF4E3A]/70 pointer-events-none'>
                                                ₽
                                             </span>
                                          </div>
                                       )}

                                       <select
                                          value={tag.emoji || ''}
                                          onChange={(e) =>
                                             updateBatchTag(tag.id, {
                                                emoji: e.target.value,
                                                emojiPosition:
                                                   tag.emojiPosition || 'price',
                                             })
                                          }
                                          className='px-1.5 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-700 cursor-pointer shrink-0'
                                          title='Смайл на ценник'
                                       >
                                          <option value=''>😊 —</option>
                                          {TOPFISH_EMOJIS.map((em) => (
                                             <option key={em.icon} value={em.icon}>
                                                {em.icon}
                                             </option>
                                          ))}
                                       </select>
                                    </div>

                                    {/* Быстрый выбор вида копчения */}
                                    <div className='grid grid-cols-4 gap-1'>
                                       {(
                                          ['XK', 'GK', 'SS', 'VYAL'] as const
                                       ).map((code) => {
                                          const cfg = PROCESSING_TYPES[code]
                                          const active =
                                             tag.processingType === code
                                          return (
                                             <button
                                                key={code}
                                                type='button'
                                                onClick={() =>
                                                   updateBatchTag(tag.id, {
                                                      processingType: code,
                                                   })
                                                }
                                                className={`py-1 rounded-lg text-[11px] font-black transition cursor-pointer border ${
                                                   active
                                                      ? 'text-[#151b32] border-slate-900 shadow-2xs'
                                                      : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                                                }`}
                                                style={
                                                   active
                                                      ? {
                                                           background: `linear-gradient(to right, ${cfg.colorStart}, ${cfg.colorEnd})`,
                                                        }
                                                      : undefined
                                                }
                                                title={cfg.label}
                                             >
                                                {cfg.badgeText}
                                             </button>
                                          )
                                       })}
                                    </div>

                                    {/* Утверждение и доп. действия */}
                                    <div className='flex items-center gap-1 pt-0.5'>
                                       <button
                                          type='button'
                                          onClick={() =>
                                             updateBatchTag(tag.id, {
                                                approved: !tag.approved,
                                             })
                                          }
                                          className={`flex-1 py-1 rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
                                             tag.approved
                                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                                : 'bg-slate-900 hover:bg-slate-800 text-white'
                                          }`}
                                       >
                                          <Check className='w-3 h-3' />
                                          <span>
                                             {tag.approved
                                                ? 'Утверждено'
                                                : 'Утвердить'}
                                          </span>
                                       </button>

                                       <button
                                          type='button'
                                          onClick={() =>
                                             handleOpenBatchItemInEditor(tag)
                                          }
                                          className='p-1 rounded-lg border border-slate-200 text-slate-400 hover:text-teal-700 hover:bg-teal-50 transition cursor-pointer'
                                          title='Открыть в детальном редакторе'
                                       >
                                          <Sliders className='w-3 h-3' />
                                       </button>

                                       <button
                                          type='button'
                                          onClick={() => removeBatchTag(tag.id)}
                                          className='p-1 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer'
                                          title='Удалить позицию'
                                       >
                                          <Trash2 className='w-3 h-3' />
                                       </button>
                                    </div>
                                 </div>
                              </div>
                           )
                        })}
                     </div>
                  )}
               </div>
            )}

            {/* === РЕЖИМ 2: РУЧНОЙ РЕДАКТОР + ОЧЕРЕДЬ === */}
            {activeMode === 'manual' && (
               <>
                  {/* Основная сетка: Редактор параметров слева + Интерактивный Live Preview справа */}
                  <div className='grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'>
               {/* ЛЕВАЯ КОЛОНКА: Панель параметров (5 колонок) */}
               <div className='lg:col-span-5 space-y-5'>
                  <div className='bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-xs space-y-5'>
                     <div className='flex items-center justify-between border-b border-slate-100 pb-3'>
                        <h3 className='font-extrabold text-slate-900 text-base flex items-center gap-2'>
                           <Sliders className='w-4 h-4 text-teal-600' />
                           <span>Параметры ценника</span>
                        </h3>
                        <button
                           type='button'
                           onClick={() => setCurrentTag(DEFAULT_TAG)}
                           className='text-xs text-slate-400 hover:text-slate-600 flex items-center gap-1 cursor-pointer'
                        >
                           <RefreshCw className='w-3.5 h-3.5' />
                           <span>Сбросить</span>
                        </button>
                     </div>

                     {/* НАЗВАНИЕ ТОВАРА */}
                     <div>
                        <label className='block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5'>
                           НАЗВАНИЕ (ОСНОВНОЕ):
                        </label>
                        <input
                           type='text'
                           value={currentTag.title}
                           onChange={(e) =>
                              setCurrentTag((prev) => ({
                                 ...prev,
                                 title: e.target.value.toUpperCase(),
                              }))
                           }
                           placeholder='СИГ, СКУМБРИЯ, ТЕРПУГ, КОЛБАСА'
                           className='w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-900 font-bold text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white transition'
                           style={{ fontFamily: '"Onest", sans-serif' }}
                        />
                     </div>

                     {/* ОПИСАНИЕ (В СКОБКАХ) */}
                     <div>
                        <div className='flex items-center justify-between mb-1.5'>
                           <label className='block text-xs font-bold text-slate-700 uppercase tracking-wider'>
                              ОПИСАНИЕ (БУДЕТ В СКОБКАХ):
                           </label>
                           <label className='flex items-center gap-1.5 text-xs text-slate-500 cursor-pointer'>
                              <input
                                 type='checkbox'
                                 checked={currentTag.underlineDescription}
                                 onChange={(e) =>
                                    setCurrentTag((prev) => ({
                                       ...prev,
                                       underlineDescription: e.target.checked,
                                    }))
                                 }
                                 className='rounded text-teal-600 focus:ring-teal-500'
                              />
                              <span>Подчеркивать текст</span>
                           </label>
                        </div>
                        <input
                           type='text'
                           value={currentTag.description}
                           onChange={(e) =>
                              setCurrentTag((prev) => ({
                                 ...prev,
                                 description: e.target.value.toUpperCase(),
                              }))
                           }
                           placeholder='БЕЗ ГОЛОВЫ / ФОРЕЛЬ, ТУНЕЦ, МАСЛЯНАЯ'
                           className='w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-900 font-bold text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white transition'
                           style={{ fontFamily: '"Onest", sans-serif' }}
                        />
                        <span className='text-[11px] text-slate-400 mt-1 block'>
                           Автоматически заключается в скобки, подчеркиваются
                           только слова внутри
                        </span>
                     </div>

                     {/* ВИД ОБРАБОТКИ (Х/К, Г/К, С/С, ВЯЛ) */}
                     <div>
                        <label className='block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2'>
                           ВИД ОБРАБОТКИ:
                        </label>
                        <div className='grid grid-cols-2 gap-2.5'>
                           {(['XK', 'GK', 'SS', 'VYAL'] as const).map(
                              (code) => {
                                 const item = PROCESSING_TYPES[code]
                                 const isSelected =
                                    currentTag.processingType === code
                                 return (
                                    <button
                                       key={code}
                                       type='button'
                                       onClick={() =>
                                          setCurrentTag((prev) => ({
                                             ...prev,
                                             processingType: code,
                                          }))
                                       }
                                       className={`p-3 rounded-2xl border text-left transition relative overflow-hidden group cursor-pointer ${
                                          isSelected
                                             ? 'border-slate-900 bg-slate-900 text-white shadow-md'
                                             : 'border-slate-200 bg-white hover:border-slate-300 text-slate-800'
                                       }`}
                                    >
                                       <div className='flex items-center justify-between'>
                                          <span
                                             className='font-black text-sm'
                                             style={{
                                                fontFamily:
                                                   '"Onest", sans-serif',
                                             }}
                                          >
                                             {item.badgeText}
                                          </span>
                                          {isSelected && (
                                             <Check className='w-4 h-4 text-teal-400' />
                                          )}
                                       </div>

                                       <div
                                          className='h-2 rounded-full mt-2 w-full'
                                          style={{
                                             background: `linear-gradient(to right, ${item.colorStart}, ${item.colorEnd})`,
                                          }}
                                       />
                                       <span
                                          className={`text-[10px] mt-1.5 block ${
                                             isSelected
                                                ? 'text-slate-300'
                                                : 'text-slate-500'
                                          }`}
                                       >
                                          {item.label.split(' ')[1]}
                                       </span>
                                    </button>
                                 )
                              }
                           )}
                        </div>

                        <div className='mt-2 text-right'>
                           <button
                              type='button'
                              onClick={() =>
                                 setCurrentTag((prev) => ({
                                    ...prev,
                                    processingType:
                                       prev.processingType === 'CUSTOM'
                                          ? 'XK'
                                          : 'CUSTOM',
                                    customProcessingText:
                                       prev.customProcessingText || 'СВЕЖ',
                                 }))
                              }
                              className='text-[11px] font-bold text-teal-700 hover:text-teal-800 underline cursor-pointer'
                           >
                              {currentTag.processingType === 'CUSTOM'
                                 ? '← Стандартные виды'
                                 : '+ Свой вид обработки'}
                           </button>
                        </div>

                        {currentTag.processingType === 'CUSTOM' && (
                           <div className='mt-3 p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5'>
                              <div>
                                 <label className='block text-[11px] font-bold text-slate-600 mb-1'>
                                    Текст шильдика:
                                 </label>
                                 <input
                                    type='text'
                                    value={
                                       currentTag.customProcessingText || ''
                                    }
                                    onChange={(e) =>
                                       setCurrentTag((prev) => ({
                                          ...prev,
                                          customProcessingText:
                                             e.target.value.toUpperCase(),
                                       }))
                                    }
                                    placeholder='СВЕЖ / АКЦИЯ / ФИЛЕ'
                                    className='w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold'
                                 />
                              </div>
                              <div className='grid grid-cols-2 gap-2'>
                                 <div>
                                    <label className='block text-[10px] text-slate-500 mb-0.5'>
                                       Цвет начала:
                                    </label>
                                    <input
                                       type='color'
                                       value={
                                          currentTag.customColorStart ||
                                          '#2b81b0'
                                       }
                                       onChange={(e) =>
                                          setCurrentTag((prev) => ({
                                             ...prev,
                                             customColorStart: e.target.value,
                                          }))
                                       }
                                       className='w-full h-8 rounded border border-slate-300 cursor-pointer'
                                    />
                                 </div>
                                 <div>
                                    <label className='block text-[10px] text-slate-500 mb-0.5'>
                                       Цвет конца:
                                    </label>
                                    <input
                                       type='color'
                                       value={
                                          currentTag.customColorEnd || '#a9e1ff'
                                       }
                                       onChange={(e) =>
                                          setCurrentTag((prev) => ({
                                             ...prev,
                                             customColorEnd: e.target.value,
                                          }))
                                       }
                                       className='w-full h-8 rounded border border-slate-300 cursor-pointer'
                                    />
                                 </div>
                              </div>
                           </div>
                        )}
                     </div>

                     {/* ЦЕНА ЗА ВЕС И ВЕС */}
                     <div className='grid grid-cols-1 sm:grid-cols-2 gap-3.5'>
                        <div>
                           <label className='block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5'>
                              {currentTag.isPromo
                                 ? 'СТАРАЯ ЦЕНА (БУДЕТ ЗАЧЁРКНУТА):'
                                 : 'ЦЕНА:'}
                           </label>
                           <div className='relative'>
                              <input
                                 type='text'
                                 value={currentTag.price}
                                 onChange={(e) =>
                                    setCurrentTag((prev) => ({
                                       ...prev,
                                       price: e.target.value,
                                    }))
                                 }
                                 placeholder='3333'
                                 className={`w-full pl-3.5 pr-8 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 font-black text-base focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white transition ${
                                    currentTag.isPromo
                                       ? 'text-slate-500 line-through'
                                       : 'text-slate-900'
                                 }`}
                                 style={{ fontFamily: '"Onest", sans-serif' }}
                              />
                              <span
                                 className='absolute right-3 top-2.5 text-base font-black text-slate-400'
                                 style={{ fontFamily: '"Onest", sans-serif' }}
                              >
                                 {currentTag.currency}
                              </span>
                           </div>
                        </div>

                        <div>
                           <label className='block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5'>
                              ВЕС:
                           </label>
                           <input
                              type='text'
                              value={currentTag.weight}
                              onChange={(e) =>
                                 setCurrentTag((prev) => ({
                                    ...prev,
                                    weight: e.target.value,
                                 }))
                              }
                              placeholder='100г., 150г, 1кг'
                              className='w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-900 font-medium text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white transition'
                              style={{ fontFamily: '"Onest", sans-serif' }}
                           />
                           <span className='text-[10px] text-slate-400 mt-1 block'>
                              Отображается справа от цены в тонкой овальной
                              рамке (без скобок)
                           </span>
                        </div>
                     </div>

                     {/* Быстрые кнопки веса */}
                     <div>
                        <div className='flex flex-wrap items-center gap-1.5'>
                           <span className='text-[11px] text-slate-400 mr-1'>
                              Быстрый вес:
                           </span>
                           {[
                              '100г',
                              '150г',
                              '200г',
                              '250г',
                              '500г',
                              '1 кг',
                              '1 шт',
                           ].map((w) => (
                              <button
                                 key={w}
                                 type='button'
                                 onClick={() =>
                                    setCurrentTag((prev) => ({
                                       ...prev,
                                       weight: w,
                                    }))
                                 }
                                 className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition cursor-pointer ${
                                    formatWeightText(currentTag.weight) ===
                                    formatWeightText(w)
                                       ? 'bg-teal-600 text-white'
                                       : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                                 }`}
                              >
                                 {w}
                              </button>
                           ))}
                           {currentTag.weight && (
                              <button
                                 type='button'
                                 onClick={() =>
                                    setCurrentTag((prev) => ({
                                       ...prev,
                                       weight: '',
                                    }))
                                 }
                                 className='px-2 py-0.5 rounded-md text-[11px] font-bold text-rose-600 hover:bg-rose-50 transition cursor-pointer'
                              >
                                 Без веса
                              </button>
                           )}
                        </div>
                     </div>

                     {/* АКЦИОННАЯ ЦЕНА (СНИЖЕНИЕ ЦЕНЫ) */}
                     <div
                        className={`p-3.5 rounded-2xl border transition space-y-2.5 ${
                           currentTag.isPromo
                              ? 'bg-[#FF4E3A]/5 border-[#FF4E3A]/40'
                              : 'bg-slate-50/70 border-slate-200/80'
                        }`}
                     >
                        <label className='flex items-center justify-between cursor-pointer'>
                           <div className='flex items-center gap-2'>
                              <span
                                 className='w-6 h-6 rounded-lg flex items-center justify-center font-black text-xs text-white shrink-0'
                                 style={{
                                    backgroundColor: currentTag.isPromo
                                       ? PROMO_CORAL_COLOR
                                       : '#94a3b8',
                                 }}
                              >
                                 ↓
                              </span>
                              <div>
                                 <span className='block text-xs font-extrabold text-slate-800 uppercase tracking-wider'>
                                    Акция (снижение цены)
                                 </span>
                                 <span className='block text-[10px] text-slate-500'>
                                    Красная новая цена, зачёркнутая старая и стрелка ↓
                                 </span>
                              </div>
                           </div>
                           <input
                              type='checkbox'
                              checked={Boolean(currentTag.isPromo)}
                              onChange={(e) => {
                                 const checked = e.target.checked
                                 setCurrentTag((prev) => ({
                                    ...prev,
                                    isPromo: checked,
                                 }))
                              }}
                              className='rounded text-[#FF4E3A] focus:ring-[#FF4E3A] w-4 h-4 cursor-pointer'
                           />
                        </label>

                        {currentTag.isPromo && (
                           <div className='pt-1'>
                              <label className='block text-[11px] font-bold text-[#FF4E3A] uppercase tracking-wider mb-1'>
                                 НОВАЯ ЦЕНА (АКЦИОННАЯ):
                              </label>
                              <div className='relative'>
                                 <input
                                    type='text'
                                    value={currentTag.promoPrice || ''}
                                    onChange={(e) =>
                                       setCurrentTag((prev) => ({
                                          ...prev,
                                          promoPrice: e.target.value,
                                       }))
                                    }
                                    placeholder='2499'
                                    className='w-full pl-3.5 pr-8 py-2 rounded-xl border border-[#FF4E3A]/50 bg-white text-[#FF4E3A] font-black text-base focus:outline-none focus:ring-2 focus:ring-[#FF4E3A] transition'
                                    style={{ fontFamily: '"Onest", sans-serif' }}
                                 />
                                 <span
                                    className='absolute right-3 top-2 text-base font-black text-[#FF4E3A]/70'
                                    style={{ fontFamily: '"Onest", sans-serif' }}
                                 >
                                    {currentTag.currency}
                                 </span>
                              </div>
                           </div>
                        )}
                     </div>

                     {/* СМАЙЛЫ ДЛЯ ЦЕННИКА */}
                     <div className='pt-2 border-t border-slate-100 space-y-2'>
                        <div className='flex items-center justify-between'>
                           <label className='text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5'>
                              <Sparkles className='w-3.5 h-3.5 text-amber-500' />
                              <span>Смайл-акцент:</span>
                           </label>
                           {currentTag.emoji && (
                              <div className='inline-flex rounded-lg bg-slate-100 p-0.5 text-[10px] font-bold'>
                                 <button
                                    type='button'
                                    onClick={() =>
                                       setCurrentTag((prev) => ({
                                          ...prev,
                                          emojiPosition: 'price',
                                       }))
                                    }
                                    className={`px-2 py-0.5 rounded-md transition cursor-pointer ${
                                       (currentTag.emojiPosition || 'price') ===
                                       'price'
                                          ? 'bg-white text-slate-900 shadow-2xs'
                                          : 'text-slate-500 hover:text-slate-800'
                                    }`}
                                 >
                                    Возле цены
                                 </button>
                                 <button
                                    type='button'
                                    onClick={() =>
                                       setCurrentTag((prev) => ({
                                          ...prev,
                                          emojiPosition: 'title',
                                       }))
                                    }
                                    className={`px-2 py-0.5 rounded-md transition cursor-pointer ${
                                       currentTag.emojiPosition === 'title'
                                          ? 'bg-white text-slate-900 shadow-2xs'
                                          : 'text-slate-500 hover:text-slate-800'
                                    }`}
                                 >
                                    В названии
                                 </button>
                              </div>
                           )}
                        </div>

                        <div className='flex flex-wrap items-center gap-1.5'>
                           <button
                              type='button'
                              onClick={() =>
                                 setCurrentTag((prev) => ({
                                    ...prev,
                                    emoji: '',
                                 }))
                              }
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                                 !currentTag.emoji
                                    ? 'bg-slate-900 text-white border-slate-900'
                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                              }`}
                           >
                              Без
                           </button>
                           {TOPFISH_EMOJIS.map((em) => (
                              <button
                                 key={em.icon}
                                 type='button'
                                 onClick={() =>
                                    setCurrentTag((prev) => ({
                                       ...prev,
                                       emoji:
                                          prev.emoji === em.icon ? '' : em.icon,
                                       emojiPosition:
                                          prev.emojiPosition || 'price',
                                    }))
                                 }
                                 className={`w-8 h-8 rounded-lg text-base flex items-center justify-center border transition cursor-pointer ${
                                    currentTag.emoji === em.icon
                                       ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-400/30 scale-105'
                                       : 'bg-white border-slate-200 hover:bg-slate-50'
                                 }`}
                                 title={em.label}
                              >
                                 {em.icon}
                              </button>
                           ))}
                        </div>
                     </div>

                     {/* КОД ТОВАРА ДЛЯ ВЕСОВ (ОБОРОТ ЦЕННИКА) */}
                     <div className='pt-2 border-t border-slate-100'>
                        <div className='flex items-center justify-between mb-1.5'>
                           <label className='text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5'>
                              <Hash className='w-3.5 h-3.5 text-teal-600' />
                              <span>Код для весов (PLU):</span>
                           </label>
                           <span className='text-[10px] font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-md border border-teal-200'>
                              Оборот ценника
                           </span>
                        </div>
                        <div className='relative'>
                           <input
                              type='text'
                              value={currentTag.productCode || ''}
                              onChange={(e) =>
                                 setCurrentTag((prev) => ({
                                    ...prev,
                                    productCode: e.target.value,
                                 }))
                              }
                              placeholder='Например: 1154'
                              className='w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-900 font-black text-lg tracking-wider focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white transition'
                              style={{ fontFamily: '"Onest", sans-serif' }}
                           />
                        </div>
                        <span className='text-[10px] text-slate-400 mt-1 block'>
                           Печатается крупными цифрами на оборотной стороне
                           ценника (для ввода на весах при взвешивании)
                        </span>
                     </div>

                     {/* НАСТРОЙКИ ФОНА И ТЕКСТУРЫ */}
                     <div className='pt-2 border-t border-slate-100'>
                        <label className='block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2'>
                           ФОН КАРТОЧКИ:
                        </label>
                        <div className='grid grid-cols-3 gap-2'>
                           <button
                              type='button'
                              onClick={() =>
                                 setCurrentTag((prev) => ({
                                    ...prev,
                                    textureMode: 'solid_blue',
                                 }))
                              }
                              className={`p-2 rounded-xl border text-center transition cursor-pointer text-xs font-bold ${
                                 currentTag.textureMode === 'solid_blue'
                                    ? 'border-teal-600 bg-teal-50 text-teal-800 ring-2 ring-teal-500/20'
                                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                              }`}
                           >
                              🔷 Просто синий
                           </button>
                           <button
                              type='button'
                              onClick={() =>
                                 setCurrentTag((prev) => ({
                                    ...prev,
                                    textureMode: 'auto',
                                 }))
                              }
                              className={`p-2 rounded-xl border text-center transition cursor-pointer text-xs font-bold ${
                                 currentTag.textureMode === 'auto'
                                    ? 'border-teal-600 bg-teal-50 text-teal-800'
                                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                              }`}
                           >
                              ⚡ Авто-текстура
                           </button>
                           <button
                              type='button'
                              onClick={() =>
                                 setCurrentTag((prev) => ({
                                    ...prev,
                                    textureMode: 'xk',
                                 }))
                              }
                              className={`p-2 rounded-xl border text-center transition cursor-pointer text-xs font-bold ${
                                 currentTag.textureMode === 'xk'
                                    ? 'border-teal-600 bg-teal-50 text-teal-800'
                                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                              }`}
                           >
                              ХК (волны)
                           </button>
                           <button
                              type='button'
                              onClick={() =>
                                 setCurrentTag((prev) => ({
                                    ...prev,
                                    textureMode: 'gk',
                                 }))
                              }
                              className={`p-2 rounded-xl border text-center transition cursor-pointer text-xs font-bold ${
                                 currentTag.textureMode === 'gk'
                                    ? 'border-teal-600 bg-teal-50 text-teal-800'
                                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                              }`}
                           >
                              ГК (дым)
                           </button>
                           <button
                              type='button'
                              onClick={() =>
                                 setCurrentTag((prev) => ({
                                    ...prev,
                                    textureMode: 'ss',
                                 }))
                              }
                              className={`p-2 rounded-xl border text-center transition cursor-pointer text-xs font-bold ${
                                 currentTag.textureMode === 'ss'
                                    ? 'border-teal-600 bg-teal-50 text-teal-800'
                                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                              }`}
                           >
                              СС (чешуя)
                           </button>
                           <button
                              type='button'
                              onClick={() =>
                                 setCurrentTag((prev) => ({
                                    ...prev,
                                    textureMode: 'vyal',
                                 }))
                              }
                              className={`p-2 rounded-xl border text-center transition cursor-pointer text-xs font-bold ${
                                 currentTag.textureMode === 'vyal'
                                    ? 'border-teal-600 bg-teal-50 text-teal-800'
                                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                              }`}
                           >
                              ВЯЛ (минерал)
                           </button>
                           <label className='col-span-3 p-2 rounded-xl border border-dashed border-slate-300 hover:border-teal-500 bg-white hover:bg-teal-50 text-center transition cursor-pointer text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5'>
                              <Upload className='w-3.5 h-3.5 text-teal-600' />
                              <span>Загрузить свой фон с компьютера</span>
                              <input
                                 type='file'
                                 accept='image/*'
                                 onChange={handleUploadCustomTexture}
                                 className='hidden'
                              />
                           </label>
                        </div>
                     </div>

                     {/* ДОПОЛНИТЕЛЬНЫЕ ПЕРЕКЛЮЧАТЕЛИ */}
                     <div className='pt-2 border-t border-slate-100 space-y-2'>
                        <label className='flex items-center justify-between text-xs font-bold text-slate-700 cursor-pointer'>
                           <span>Курсив для названия (как на образцах)</span>
                           <input
                              type='checkbox'
                              checked={currentTag.isItalic}
                              onChange={(e) =>
                                 setCurrentTag((prev) => ({
                                    ...prev,
                                    isItalic: e.target.checked,
                                 }))
                              }
                              className='rounded text-teal-600 focus:ring-teal-500 w-4 h-4'
                           />
                        </label>

                        <label className='flex items-center justify-between text-xs font-bold text-slate-700 cursor-pointer'>
                           <span>Отображать логотип «ТопФиш»</span>
                           <input
                              type='checkbox'
                              checked={currentTag.showLogo}
                              onChange={(e) =>
                                 setCurrentTag((prev) => ({
                                    ...prev,
                                    showLogo: e.target.checked,
                                 }))
                              }
                              className='rounded text-teal-600 focus:ring-teal-500 w-4 h-4'
                           />
                        </label>
                     </div>
                  </div>
               </div>

               {/* ПРАВАЯ КОЛОНКА: Интерактивный Live Preview ценника (7 колонок) */}
               <div className='lg:col-span-7 space-y-5'>
                  <div className='bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-xs space-y-4'>
                     <div className='flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3'>
                        <div className='flex items-center gap-2'>
                           <Eye className='w-4 h-4 text-teal-600' />
                           <h3 className='font-extrabold text-slate-900 text-base'>
                              Живой предпросмотр
                           </h3>
                        </div>
                        <div className='inline-flex rounded-xl p-0.5 bg-slate-100 border border-slate-200'>
                           <button
                              type='button'
                              onClick={() => setPreviewSide('front')}
                              className={`px-3 py-1 text-xs font-bold rounded-lg transition cursor-pointer ${
                                 previewSide === 'front'
                                    ? 'bg-white text-slate-900 shadow-2xs'
                                    : 'text-slate-600 hover:text-slate-900'
                              }`}
                           >
                              Лицевая
                           </button>
                           <button
                              type='button'
                              onClick={() => setPreviewSide('back')}
                              className={`px-3 py-1 text-xs font-bold rounded-lg transition flex items-center gap-1 cursor-pointer ${
                                 previewSide === 'back'
                                    ? 'bg-teal-600 text-white shadow-2xs'
                                    : 'text-slate-600 hover:text-slate-900'
                              }`}
                           >
                              <Hash className='w-3.5 h-3.5' />
                              <span>Оборот (код весов)</span>
                           </button>
                        </div>
                     </div>

                     {/* САМА КАРТОЧКА ЦЕННИКА (Шрифт Onest, 100% точное соответствие с Canvas и печатью, 10см х 6см) */}
                     <div className='w-full overflow-hidden rounded-2xl shadow-xl shadow-slate-900/10 border border-slate-300/80 bg-slate-900'>
                        {previewSide === 'front' ? (
                           <div
                              ref={previewCardRef}
                              className='relative w-full aspect-[10/6] select-none overflow-hidden'
                              style={{
                                 containerType: 'inline-size',
                                 backgroundColor: '#171d41',
                                 backgroundImage: activeTextureUrl
                                    ? `url(${activeTextureUrl})`
                                    : 'none',
                                 backgroundSize: 'cover',
                                 backgroundPosition: 'center',
                              }}
                           >
                              {/* 1. Верхний текст: Название и Описание */}
                              <div
                                 className='absolute left-[4.8%] max-w-[90%] text-white select-none'
                                 style={{
                                    top: `${effectiveTitleTopPercent}%`,
                                    fontFamily: '"Onest", sans-serif',
                                    fontStyle: currentTag.isItalic
                                       ? 'italic'
                                       : 'normal',
                                    fontWeight: 700,
                                    textTransform: 'uppercase',
                                    lineHeight: 1.08,
                                    fontSize: pxToCqi(effectiveTitleFontSize),
                                    transform: `translate(${pxToCqi(currentTag.titleOffsetX !== undefined ? currentTag.titleOffsetX : TOPFISH_DEFAULTS.titleOffsetX)}, ${pxToCqi(currentTag.titleOffsetY !== undefined ? currentTag.titleOffsetY : TOPFISH_DEFAULTS.titleOffsetY)})`,
                                    padding: '0.4% 0.8%',
                                    maxWidth: '90.4%',
                                    wordBreak: 'normal',
                                    overflowWrap: 'normal',
                                 }}
                              >
                                 <PriceTagTitleLines
                                    lines={effectiveTitleLayout.lines}
                                    underlineDescription={
                                       currentTag.underlineDescription
                                    }
                                    keyPrefix='lp'
                                 />
                              </div>

                              {/* 2. ЦЕНА, АКЦИЯ И ВЕС СПРАВА */}
                              <PriceTagPriceBlock
                                 tag={currentTag}
                                 priceFontSize={effectivePriceFontSize}
                                 weightFontSize={effectiveWeightFontSize}
                                 priceOffsetX={
                                    currentTag.priceOffsetX !== undefined
                                       ? currentTag.priceOffsetX
                                       : TOPFISH_DEFAULTS.priceOffsetX
                                 }
                                 priceOffsetY={
                                    currentTag.priceOffsetY !== undefined
                                       ? currentTag.priceOffsetY
                                       : TOPFISH_DEFAULTS.priceOffsetY
                                 }
                                 weightOffsetX={
                                    currentTag.weightOffsetX !== undefined
                                       ? currentTag.weightOffsetX
                                       : TOPFISH_DEFAULTS.weightOffsetX
                                 }
                                 weightOffsetY={
                                    currentTag.weightOffsetY !== undefined
                                       ? currentTag.weightOffsetY
                                       : TOPFISH_DEFAULTS.weightOffsetY
                                 }
                                 weightBrightness={
                                    currentTag.weightBrightness !== undefined
                                       ? currentTag.weightBrightness
                                       : TOPFISH_DEFAULTS.weightBrightness
                                 }
                                 toUnit={pxToCqi}
                                 rightPaddingPercent={
                                    currentTag.isPromo
                                       ? '2.4%'
                                       : cleanWeightText
                                         ? '1.4%'
                                         : '3.5%'
                                 }
                              />

                              {/* 3. ШИЛЬДИК ОБРАБОТКИ В ЛЕВОМ НИЖНЕМ УГЛУ */}
                              <div
                                 className='absolute left-0 bottom-0 flex items-center justify-center font-black origin-bottom-left select-none'
                                 style={{
                                    height: '24%',
                                    minWidth: '26%',
                                    paddingLeft: '3.5%',
                                    paddingRight: '3.5%',
                                    borderTopRightRadius: '32px',
                                    background: `linear-gradient(to right, ${currentProcConfig.colorStart}, ${currentProcConfig.colorEnd})`,
                                    color: '#151b32',
                                    fontSize: pxToCqi(
                                       Math.round(
                                          82 *
                                             ((currentTag.badgeScale ||
                                                TOPFISH_DEFAULTS.badgeScale) /
                                                100)
                                       )
                                    ),
                                    fontFamily: '"Onest", sans-serif',
                                    lineHeight: 1,
                                    transform: `scale(${(currentTag.badgeScale || TOPFISH_DEFAULTS.badgeScale) / 100})`,
                                    transformOrigin: 'bottom left',
                                 }}
                              >
                                 {currentProcConfig.badgeText}
                              </div>

                              {/* 4. ЛОГОТИП ТОПФИШ В ПРАВОМ НИЖНЕМ УГЛУ */}
                              {currentTag.showLogo && (
                                 <div
                                    className='absolute right-[3.6%] bottom-[4.8%] w-[23%] max-w-[240px] origin-bottom-right'
                                    style={{
                                       transform: `scale(${(currentTag.logoScale || TOPFISH_DEFAULTS.logoScale) / 100})`,
                                       transformOrigin: 'bottom right',
                                    }}
                                 >
                                    <img
                                       src='/Logo%20price.png'
                                       alt='ТопФиш Копченая рыба'
                                       className='w-full h-auto object-contain drop-shadow-sm pointer-events-none'
                                    />
                                 </div>
                              )}
                           </div>
                        ) : (
                           <div
                              ref={previewCardRef}
                              className='relative w-full aspect-[10/6] select-none overflow-hidden bg-white border-4 border-dashed border-slate-300 p-[3.5%] flex flex-col justify-between'
                              style={{
                                 containerType: 'inline-size',
                                 fontFamily: '"Onest", sans-serif',
                              }}
                           >
                              {/* Верхняя полоса: Название + вид обработки */}
                              <div className='flex items-center justify-between border-b-2 border-slate-200 pb-[2%]'>
                                 <div
                                    className='font-bold text-slate-800 uppercase tracking-tight truncate max-w-[75%]'
                                    style={{ fontSize: '3.6cqi' }}
                                 >
                                    <span>
                                       {currentTag.title || 'НАЗВАНИЕ ТОВАРА'}
                                    </span>
                                    {currentTag.description && (
                                       <span className='text-slate-500 font-semibold ml-1.5'>
                                          ({currentTag.description})
                                       </span>
                                    )}
                                 </div>
                                 <div
                                    className='font-black text-slate-700 uppercase tracking-wider shrink-0'
                                    style={{ fontSize: '3.6cqi' }}
                                 >
                                    {currentProcConfig.badgeText}
                                 </div>
                              </div>

                              {/* Центр: Крупный код для весов */}
                              <div className='flex flex-col items-center justify-center py-[1%] text-center'>
                                 <span
                                    className='font-bold uppercase tracking-widest text-slate-400 mb-[0.5%]'
                                    style={{ fontSize: '2.8cqi' }}
                                 >
                                    КОД ДЛЯ ВЕСОВ / PLU
                                 </span>
                                 <span
                                    className='font-black text-slate-900 tracking-wider leading-none select-all'
                                    style={{
                                       fontSize:
                                          (currentTag.productCode || '')
                                             .length <= 4
                                             ? '19cqi'
                                             : (currentTag.productCode || '')
                                                    .length <= 6
                                               ? '15cqi'
                                               : '11cqi',
                                    }}
                                 >
                                    {currentTag.productCode || '—'}
                                 </span>
                              </div>

                              {/* Нижняя полоса: бренд и цена */}
                              <div className='flex items-center justify-between border-t-2 border-slate-200 pt-[2%]'>
                                 <span
                                    className='font-extrabold text-slate-400 tracking-wider uppercase'
                                    style={{ fontSize: '3cqi' }}
                                 >
                                    ТОПФИШ
                                 </span>
                                 <div
                                    className='font-bold text-slate-800 flex items-center gap-1.5'
                                    style={{ fontSize: '3.4cqi' }}
                                 >
                                    <span>
                                       {getEffectivePrices(currentTag).mainPrice}{' '}
                                       {currentTag.currency || '₽'}
                                    </span>
                                    {cleanWeightText && (
                                       <span className='text-slate-500 font-semibold'>
                                          / {cleanWeightText}
                                       </span>
                                    )}
                                 </div>
                              </div>
                           </div>
                        )}
                     </div>

                     {/* Кнопки действий под карточкой предпросмотра */}
                     <div className='grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2'>
                        <button
                           type='button'
                           onClick={handleAddToQueue}
                           className='px-5 py-3.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-sm sm:text-base font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-xs'
                        >
                           <Plus className='w-5 h-5 text-teal-600' />
                           <span>В очередь</span>
                        </button>

                        <button
                           type='button'
                           onClick={() => handleExportPDF([currentTag])}
                           className='px-5 py-3.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-sm sm:text-base font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-xs'
                           title='Скачать данный ценник в PDF со строгим размером 10x6 см'
                        >
                           <FileText className='w-5 h-5 text-rose-600' />
                           <span>PDF 10×6</span>
                        </button>
                     </div>
                  </div>
               </div>
            </div>

            {/* ОЧЕРЕДЬ НА ПЕЧАТЬ (ПАКЕТНАЯ ПЕЧАТЬ НА А4) */}
            <div className='bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4'>
               <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4'>
                  <div>
                     <div className='flex items-center gap-2'>
                        <Printer className='w-5 h-5 text-teal-600' />
                        <h3 className='font-extrabold text-slate-900 text-lg'>
                           Очередь ценников на печать (Лист А4)
                        </h3>
                        <span className='px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700'>
                           {printQueue.length} шт.
                        </span>
                     </div>
                     <p className='text-xs text-slate-500 mt-0.5'>
                        Сформируйте список ценников и распечатайте их сеткой на
                        листах А4
                     </p>
                  </div>

                  <div className='flex flex-wrap items-center gap-2'>
                     {printQueue.length > 0 && (
                        <>
                           <button
                              type='button'
                              onClick={() => handleExportPDF(printQueue)}
                              className='px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer'
                              title='Скачать все ценники из очереди в виде готового PDF файла (10x6 см, 8 шт на лист А4)'
                           >
                              <FileText className='w-4 h-4' />
                              <span>Скачать PDF ({printQueue.length})</span>
                           </button>

                           <button
                              type='button'
                              onClick={() => setPrintQueue([])}
                              className='px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer'
                           >
                              <Trash2 className='w-3.5 h-3.5' />
                              <span>Очистить</span>
                           </button>
                        </>
                     )}
                  </div>
               </div>

               {/* Настройки печати сетки */}
               {printQueue.length > 0 && (
                  <div className='flex flex-wrap items-center justify-between gap-4 p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700'>
                     <div className='flex items-center gap-2.5'>
                        <span className='text-slate-400'>Формат ценника:</span>
                        <span className='px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-800 font-extrabold text-xs shadow-2xs'>
                           10 см ширина × 6 см высота
                        </span>
                        <span className='text-slate-400 text-[11px] font-normal'>
                           (строгий стандарт, 8 шт на лист А4)
                        </span>
                     </div>

                     <div className='flex items-center gap-2'>
                        <span className='text-slate-400'>Печать:</span>
                        <select
                           value={printSideMode}
                           onChange={(e) =>
                              setPrintSideMode(e.target.value as any)
                           }
                           className='bg-white font-bold text-slate-800 text-xs px-2 py-1 rounded-lg border border-slate-300 focus:outline-teal-500 cursor-pointer'
                        >
                           <option value='both'>
                              Лицо + Оборот (коды весов)
                           </option>
                           <option value='front_only'>Только лицо</option>
                           <option value='back_only'>
                              Только коды весов (оборот)
                           </option>
                        </select>
                     </div>
                  </div>
               )}

               {/* Список ценников в очереди */}
               {printQueue.length === 0 ? (
                  <div className='py-12 text-center text-slate-400'>
                     <Printer className='w-10 h-10 mx-auto mb-2 text-slate-300' />
                     <p className='text-sm font-bold text-slate-600'>
                        Очередь печати пуста
                     </p>
                     <p className='text-xs text-slate-400 mt-1 max-w-md mx-auto'>
                        Нажмите кнопку «В очередь» в редакторе выше, чтобы
                        отправить ценник в очередь и распечатать несколько
                        ценников на листе А4.
                     </p>
                  </div>
               ) : (
                  <div className='grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5'>
                     {printQueue.map((tag) => {
                        const proc =
                           tag.processingType === 'CUSTOM'
                              ? {
                                   badgeText: tag.customProcessingText || 'ТОП',
                                   colorStart:
                                      tag.customColorStart || '#2b81b0',
                                   colorEnd: tag.customColorEnd || '#a9e1ff',
                                }
                              : PROCESSING_TYPES[tag.processingType]

                        const tagTexture =
                           tag.textureMode === 'custom' && tag.customTextureUrl
                              ? tag.customTextureUrl
                              : tag.textureMode === 'solid' ||
                                  tag.textureMode === 'solid_blue'
                                ? ''
                                : tag.textureMode === 'auto'
                                  ? tag.processingType === 'CUSTOM'
                                     ? '/textures/xk.jpg'
                                     : PROCESSING_TYPES[tag.processingType]
                                          .textureUrl
                                  : `/textures/${tag.textureMode}.jpg`

                        const cleanItemWeight = formatWeightText(tag.weight)
                        const titleEmoji =
                           tag.emoji && tag.emojiPosition === 'title'
                              ? tag.emoji
                              : ''
                        const itemLayout = computeDynamicTitleLayout(
                           tag.title,
                           tag.description,
                           titleEmoji
                        )
                        const itemTitleFontSize =
                           tag.titleFontSize || itemLayout.fontSize
                        const itemTitleTopPercent =
                           itemLayout.dynamicTitleTopPercent
                        const itemPriceFontSize =
                           tag.priceFontSize ||
                           computeDynamicPriceFontSize(
                              getEffectivePrices(tag).mainPrice,
                              Boolean(tag.isPromo)
                           )
                        const itemWeightFontSize =
                           tag.weightFontSize || TOPFISH_DEFAULTS.weightFontSize
                        const itemTitleOffsetX =
                           tag.titleOffsetX !== undefined
                              ? tag.titleOffsetX
                              : TOPFISH_DEFAULTS.titleOffsetX
                        const itemTitleOffsetY =
                           tag.titleOffsetY !== undefined
                              ? tag.titleOffsetY
                              : TOPFISH_DEFAULTS.titleOffsetY
                        const itemPriceOffsetX =
                           tag.priceOffsetX !== undefined
                              ? tag.priceOffsetX
                              : TOPFISH_DEFAULTS.priceOffsetX
                        const itemPriceOffsetY =
                           tag.priceOffsetY !== undefined
                              ? tag.priceOffsetY
                              : TOPFISH_DEFAULTS.priceOffsetY
                        const itemWeightOffsetX =
                           tag.weightOffsetX !== undefined
                              ? tag.weightOffsetX
                              : TOPFISH_DEFAULTS.weightOffsetX
                        const itemWeightOffsetY =
                           tag.weightOffsetY !== undefined
                              ? tag.weightOffsetY
                              : TOPFISH_DEFAULTS.weightOffsetY
                        const itemWeightBrightness =
                           tag.weightBrightness !== undefined
                              ? tag.weightBrightness
                              : TOPFISH_DEFAULTS.weightBrightness
                        const itemBadgeScale =
                           tag.badgeScale || TOPFISH_DEFAULTS.badgeScale
                        const itemLogoScale =
                           tag.logoScale || TOPFISH_DEFAULTS.logoScale

                        return (
                           <div
                              key={tag.id}
                              className='p-3 rounded-2xl border border-slate-200 bg-white hover:border-slate-300 shadow-2xs transition flex flex-col justify-between group'
                           >
                              <div
                                 className='relative w-full aspect-[10/6] rounded-xl overflow-hidden mb-2.5 select-none'
                                 style={{
                                    containerType: 'inline-size',
                                    backgroundColor: '#171d41',
                                    backgroundImage: tagTexture
                                       ? `url(${tagTexture})`
                                       : 'none',
                                    backgroundSize: 'cover',
                                    backgroundPosition: 'center',
                                 }}
                              >
                                 {/* 1. Верхний текст: Название и Описание */}
                                 <div
                                    className='absolute left-[4.8%] max-w-[90%] text-white'
                                    style={{
                                       top: itemTitleTopPercent + '%',
                                       fontFamily: '"Onest", sans-serif',
                                       fontStyle: tag.isItalic
                                          ? 'italic'
                                          : 'normal',
                                       fontWeight: 700,
                                       textTransform: 'uppercase',
                                       lineHeight: 1.08,
                                       fontSize: pxToCqi(itemTitleFontSize),
                                       transform: `translate(${pxToCqi(itemTitleOffsetX)}, ${pxToCqi(itemTitleOffsetY)})`,
                                       padding: '0.4% 0.8%',
                                       maxWidth: '90.4%',
                                       wordBreak: 'normal',
                                       overflowWrap: 'normal',
                                    }}
                                 >
                                    <PriceTagTitleLines
                                       lines={itemLayout.lines}
                                       underlineDescription={
                                          tag.underlineDescription
                                       }
                                       keyPrefix={`q-${tag.id}`}
                                    />
                                 </div>

                                 {/* 2. ЦЕНА, АКЦИЯ И ВЕС СПРАВА */}
                                 <PriceTagPriceBlock
                                    tag={tag}
                                    priceFontSize={itemPriceFontSize}
                                    weightFontSize={itemWeightFontSize}
                                    priceOffsetX={itemPriceOffsetX}
                                    priceOffsetY={itemPriceOffsetY}
                                    weightOffsetX={itemWeightOffsetX}
                                    weightOffsetY={itemWeightOffsetY}
                                    weightBrightness={itemWeightBrightness}
                                    toUnit={pxToCqi}
                                    rightPaddingPercent={
                                       tag.isPromo
                                          ? '2.4%'
                                          : cleanItemWeight
                                            ? '1.4%'
                                            : '3.5%'
                                    }
                                 />

                                 {/* 3. ШИЛЬДИК ОБРАБОТКИ В ЛЕВОМ НИЖНЕМ УГЛУ */}
                                 <div
                                    className='absolute left-0 bottom-0 flex items-center justify-center font-black origin-bottom-left'
                                    style={{
                                       height: '24%',
                                       minWidth: '26%',
                                       paddingLeft: '3.5%',
                                       paddingRight: '3.5%',
                                       borderTopRightRadius: '32px',
                                       background: `linear-gradient(to right, ${proc.colorStart}, ${proc.colorEnd})`,
                                       color: '#151b32',
                                       fontSize: pxToCqi(
                                          Math.round(
                                             82 * (itemBadgeScale / 100)
                                          )
                                       ),
                                       fontFamily: '"Onest", sans-serif',
                                       lineHeight: 1,
                                       transform: `scale(${itemBadgeScale / 100})`,
                                       transformOrigin: 'bottom left',
                                    }}
                                 >
                                    {proc.badgeText}
                                 </div>

                                 {/* 4. ЛОГОТИП ТОПФИШ В ПРАВОМ НИЖНЕМ УГЛУ */}
                                 {tag.showLogo && (
                                    <div
                                       className='absolute right-[3.6%] bottom-[4.8%] w-[23%] max-w-[240px] pointer-events-none origin-bottom-right'
                                       style={{
                                          transform: `scale(${itemLogoScale / 100})`,
                                          transformOrigin: 'bottom right',
                                       }}
                                    >
                                       <img
                                          src='/Logo%20price.png'
                                          alt='ТопФиш'
                                          className='w-full h-auto object-contain drop-shadow-sm'
                                       />
                                    </div>
                                 )}
                              </div>

                              <div className='flex items-center justify-between pt-1 border-t border-slate-100 text-xs'>
                                 <div className='flex items-center gap-1.5 min-w-0 mr-2'>
                                    <button
                                       type='button'
                                       onClick={() => handleLoadFromQueue(tag)}
                                       className='font-bold text-teal-700 hover:text-teal-900 text-left truncate cursor-pointer'
                                    >
                                       {tag.title}
                                    </button>
                                    {tag.productCode && (
                                       <span className='inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-slate-100 text-slate-700 font-mono text-[10px] font-bold rounded shrink-0'>
                                          <Hash className='w-2.5 h-2.5 text-teal-600' />
                                          {tag.productCode}
                                       </span>
                                    )}
                                 </div>
                                 <button
                                    type='button'
                                    onClick={() =>
                                       handleRemoveFromQueue(tag.id)
                                    }
                                    className='text-slate-400 hover:text-rose-600 p-1 transition cursor-pointer'
                                    title='Удалить из очереди'
                                 >
                                    <Trash2 className='w-3.5 h-3.5' />
                                 </button>
                              </div>
                           </div>
                        )
                     })}
                  </div>
               )}
            </div>
               </>
            )}
         </div>

         {/* ПЕЧАТНАЯ ВЕРСТКА ДЛЯ СЕТКИ НА А4 (Отображается только в окне печати @media print, строгий формат 10см x 6см) */}
         <div className='hidden print:block print:w-full'>
            <style
               dangerouslySetInnerHTML={{
                  __html: `
          @media print {
            body {
              background: #fff !important;
              color: #000 !important;
              margin: 0 !important;
              padding: 0 !important;
            }
            @page {
              size: A4 portrait;
              margin: 8mm 5mm 5mm 5mm;
            }
            header, nav, aside, footer, .print-screen-content, .print-hidden, .no-print, [role="navigation"] {
              display: none !important;
            }
            * {
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            .print-price-tags-sheet {
              display: block !important;
              width: 200mm !important;
              margin: 0 auto !important;
            }
            .print-page-wrapper {
              width: 200mm !important;
              height: 275mm !important;
              page-break-after: always !important;
              break-after: page !important;
              margin: 0 auto !important;
            }
            .print-tags-grid {
              display: grid !important;
              grid-template-columns: 100mm 100mm !important;
              grid-auto-rows: 60mm !important;
              gap: 0mm 0mm !important;
              justify-content: center !important;
              width: 200mm !important;
            }
            .print-tag-card {
              width: 100mm !important;
              min-width: 100mm !important;
              max-width: 100mm !important;
              height: 60mm !important;
              min-height: 60mm !important;
              max-height: 60mm !important;
              page-break-inside: avoid !important;
              break-inside: avoid !important;
              box-sizing: border-box !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
              overflow: hidden !important;
              position: relative !important;
            }
            .print-tag-card-back {
              width: 100mm !important;
              min-width: 100mm !important;
              max-width: 100mm !important;
              height: 60mm !important;
              min-height: 60mm !important;
              max-height: 60mm !important;
              background-color: #ffffff !important;
              border: 1px dashed #94a3b8 !important;
              box-sizing: border-box !important;
              page-break-inside: avoid !important;
              break-inside: avoid !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
              position: relative !important;
              display: flex !important;
              flex-direction: column !important;
              justify-content: space-between !important;
              padding: 4mm 6mm !important;
            }
          }
        `,
               }}
            />

            <div className='print-price-tags-sheet'>
               {(() => {
                  const targetTags =
                     printQueue.length > 0 ? printQueue : [currentTag]
                  const tagsPerPage = 8
                  const numBatches = Math.max(
                     1,
                     Math.ceil(targetTags.length / tagsPerPage)
                  )
                  const needFront =
                     printSideMode === 'both' || printSideMode === 'front_only'
                  const needBack =
                     printSideMode === 'both' || printSideMode === 'back_only'

                  const pages: React.ReactNode[] = []

                  for (let b = 0; b < numBatches; b++) {
                     const start = b * tagsPerPage
                     const count = Math.min(
                        tagsPerPage,
                        targetTags.length - start
                     )
                     const batchTags = targetTags.slice(start, start + count)

                     // 1. Лицевая сторона (до 8 карточек на листе А4)
                     if (needFront) {
                        pages.push(
                           <div
                              key={'front_page_' + b}
                              className='print-page-wrapper'
                           >
                              <div className='print-tags-grid grid grid-cols-2 gap-2 justify-center'>
                                 {batchTags.map((tag, tagIdx) => {
                                    const proc =
                                       tag.processingType === 'CUSTOM'
                                          ? {
                                               badgeText:
                                                  tag.customProcessingText ||
                                                  'ТОП',
                                               colorStart:
                                                  tag.customColorStart ||
                                                  '#2b81b0',
                                               colorEnd:
                                                  tag.customColorEnd ||
                                                  '#a9e1ff',
                                            }
                                          : PROCESSING_TYPES[tag.processingType]

                                    const tagTexture =
                                       tag.textureMode === 'custom' &&
                                       tag.customTextureUrl
                                          ? tag.customTextureUrl
                                          : tag.textureMode === 'solid' ||
                                              tag.textureMode === 'solid_blue'
                                            ? ''
                                            : tag.textureMode === 'auto'
                                              ? tag.processingType === 'CUSTOM'
                                                 ? '/textures/xk.jpg'
                                                 : PROCESSING_TYPES[
                                                      tag.processingType
                                                   ].textureUrl
                                              : '/textures/' +
                                                tag.textureMode +
                                                '.jpg'

                                    const isEco = false
                                    const cleanItemWeight = formatWeightText(
                                       tag.weight
                                    )
                                    const printScale = 0.369 // 100mm / 1024px ≈ 0.369px per base px на листе печати А4
                                    const toPrintPx = (px: number) =>
                                       `${Math.round(px * printScale)}px`
                                    const titleEmoji =
                                       tag.emoji && tag.emojiPosition === 'title'
                                          ? tag.emoji
                                          : ''
                                    const itemLayout = computeDynamicTitleLayout(
                                       tag.title,
                                       tag.description,
                                       titleEmoji
                                    )
                                    const printTitleFontSize = Math.round(
                                       (tag.titleFontSize ||
                                          itemLayout.fontSize) * printScale
                                    )
                                    const printTitleTopPercent =
                                       itemLayout.dynamicTitleTopPercent
                                    const rawPriceFontSize =
                                       tag.priceFontSize ||
                                       computeDynamicPriceFontSize(
                                          getEffectivePrices(tag).mainPrice,
                                          Boolean(tag.isPromo)
                                       )
                                    const rawWeightFontSize =
                                       tag.weightFontSize ||
                                       TOPFISH_DEFAULTS.weightFontSize
                                    const printTitleOffsetY = Math.round(
                                       (tag.titleOffsetY !== undefined
                                          ? tag.titleOffsetY
                                          : TOPFISH_DEFAULTS.titleOffsetY) *
                                          printScale
                                    )
                                    const printTitleOffsetX = Math.round(
                                       (tag.titleOffsetX !== undefined
                                          ? tag.titleOffsetX
                                          : TOPFISH_DEFAULTS.titleOffsetX) *
                                          printScale
                                    )
                                    const rawPriceOffsetY =
                                       tag.priceOffsetY !== undefined
                                          ? tag.priceOffsetY
                                          : TOPFISH_DEFAULTS.priceOffsetY
                                    const rawPriceOffsetX =
                                       tag.priceOffsetX !== undefined
                                          ? tag.priceOffsetX
                                          : TOPFISH_DEFAULTS.priceOffsetX
                                    const rawWeightOffsetY =
                                       tag.weightOffsetY !== undefined
                                          ? tag.weightOffsetY
                                          : TOPFISH_DEFAULTS.weightOffsetY
                                    const rawWeightOffsetX =
                                       tag.weightOffsetX !== undefined
                                          ? tag.weightOffsetX
                                          : TOPFISH_DEFAULTS.weightOffsetX
                                    const printWeightBrightness =
                                       tag.weightBrightness !== undefined
                                          ? tag.weightBrightness
                                          : TOPFISH_DEFAULTS.weightBrightness
                                    const printBadgeScale =
                                       (tag.badgeScale ||
                                          TOPFISH_DEFAULTS.badgeScale) / 100
                                    const printLogoScale =
                                       (tag.logoScale ||
                                          TOPFISH_DEFAULTS.logoScale) / 100

                                    return (
                                       <div
                                          key={tag.id || tagIdx}
                                          className={
                                             isEco
                                                ? 'print-tag-card relative border border-dashed border-slate-400 overflow-hidden'
                                                : 'print-tag-card relative overflow-hidden'
                                          }
                                          style={{
                                             width: '100mm',
                                             height: '60mm',
                                             backgroundColor: isEco
                                                ? '#ffffff'
                                                : '#171d41',
                                             backgroundImage: tagTexture
                                                ? 'url(' + tagTexture + ')'
                                                : 'none',
                                             backgroundSize: 'cover',
                                             backgroundPosition: 'center',
                                             color: isEco
                                                ? '#000000'
                                                : '#ffffff',
                                          }}
                                       >
                                          {/* Название и описание */}
                                          <div
                                             className='absolute left-[4.8%] max-w-[90%]'
                                             style={{
                                                top: printTitleTopPercent + '%',
                                                color: isEco ? '#000000' : '#ffffff',
                                                fontFamily: '"Onest", sans-serif',
                                                fontStyle: tag.isItalic ? 'italic' : 'normal',
                                                fontWeight: 700,
                                                textTransform: 'uppercase',
                                                lineHeight: 1.08,
                                                fontSize: printTitleFontSize + 'px',
                                                transform: 'translate(' + printTitleOffsetX + 'px, ' + printTitleOffsetY + 'px)',
                                                maxWidth: '90.4%',
                                                wordBreak: 'normal',
                                                overflowWrap: 'normal',
                                             }}
                                          >
                                             <PriceTagTitleLines
                                                lines={itemLayout.lines}
                                                underlineDescription={
                                                   tag.underlineDescription
                                                }
                                                keyPrefix={`pr-${tag.id || tagIdx}`}
                                             />
                                          </div>

                                          {/* Цена, акция и вес у правого края */}
                                          <PriceTagPriceBlock
                                             tag={tag}
                                             priceFontSize={rawPriceFontSize}
                                             weightFontSize={rawWeightFontSize}
                                             priceOffsetX={rawPriceOffsetX}
                                             priceOffsetY={rawPriceOffsetY}
                                             weightOffsetX={rawWeightOffsetX}
                                             weightOffsetY={rawWeightOffsetY}
                                             weightBrightness={printWeightBrightness}
                                             toUnit={toPrintPx}
                                             rightPaddingPercent={
                                                tag.isPromo
                                                   ? '3.5%'
                                                   : cleanItemWeight
                                                     ? '3%'
                                                     : '5%'
                                             }
                                          />

                                          {/* Шильдик вида обработки */}
                                          <div
                                             className='absolute left-[1.5%] bottom-0 flex items-center justify-center font-black'
                                             style={{
                                                height: '24%',
                                                minWidth: '26%',
                                                paddingLeft: '3.5%',
                                                paddingRight: '3.5%',
                                                borderTopRightRadius: '20px',
                                                background:
                                                   'linear-gradient(to right, ' +
                                                   proc.colorStart +
                                                   ', ' +
                                                   proc.colorEnd +
                                                   ')',
                                                color: '#151b32',
                                                fontSize:
                                                   Math.round(
                                                      24 * printBadgeScale
                                                   ) + 'px',
                                                fontFamily:
                                                   '"Onest", sans-serif',
                                                lineHeight: 1,
                                                transform:
                                                   'scale(' +
                                                   printBadgeScale +
                                                   ')',
                                                transformOrigin: 'bottom left',
                                             }}
                                          >
                                             {proc.badgeText}
                                          </div>

                                          {/* Логотип ТопФиш */}
                                          {tag.showLogo && (
                                             <div
                                                className='absolute right-[5.3%] bottom-[4.8%] w-[22%] max-w-[95px]'
                                                style={{
                                                   transform:
                                                      'scale(' +
                                                      printLogoScale +
                                                      ')',
                                                   transformOrigin:
                                                      'bottom right',
                                                }}
                                             >
                                                <img
                                                   src='/Logo%20price.png'
                                                   alt='ТопФиш'
                                                   className='w-full h-auto object-contain'
                                                   style={{
                                                      filter: isEco
                                                         ? 'invert(1)'
                                                         : 'none',
                                                   }}
                                                />
                                             </div>
                                          )}
                                       </div>
                                    )
                                 })}
                              </div>
                           </div>
                        )
                     }

                     // 2. Оборотная сторона (зеркальная по колонкам для идеального двустороннего совмещения при резке)
                     if (needBack) {
                        const numRows = Math.ceil(batchTags.length / 2)
                        const backSlots: {
                           tag: PriceTagItem | null
                           key: string
                        }[] = []
                        for (let r = 0; r < numRows; r++) {
                           const leftTag = batchTags[r * 2 + 1] || null // был справа на лице -> слева на обороте
                           const rightTag = batchTags[r * 2] || null // был слева на лице -> справа на обороте
                           backSlots.push({
                              tag: leftTag,
                              key: 'back_' + b + '_r' + r + '_c0',
                           })
                           backSlots.push({
                              tag: rightTag,
                              key: 'back_' + b + '_r' + r + '_c1',
                           })
                        }

                        pages.push(
                           <div
                              key={'back_page_' + b}
                              className='print-page-wrapper'
                           >
                              <div className='print-tags-grid grid grid-cols-2 gap-2 justify-center'>
                                 {backSlots.map((slot) => {
                                    if (!slot.tag) {
                                       return (
                                          <div
                                             key={slot.key}
                                             className='print-tag-card-back opacity-0'
                                             style={{
                                                width: '100mm',
                                                height: '60mm',
                                             }}
                                          />
                                       )
                                    }
                                    const bTag = slot.tag
                                    const procBadge =
                                       bTag.processingType === 'CUSTOM'
                                          ? bTag.customProcessingText || 'ТОП'
                                          : PROCESSING_TYPES[
                                               bTag.processingType
                                            ]?.badgeText || ''
                                    const code =
                                       (bTag.productCode || '').trim() || '—'
                                    const cleanWeight = formatWeightText(
                                       bTag.weight
                                    )

                                    return (
                                       <div
                                          key={slot.key}
                                          className='print-tag-card-back'
                                          style={{
                                             width: '100mm',
                                             height: '60mm',
                                             fontFamily: '"Onest", sans-serif',
                                          }}
                                       >
                                          {/* Верхняя строка: Название + вид обработки */}
                                          <div
                                             className='flex items-center justify-between border-b border-slate-300 pb-1'
                                             style={{ lineHeight: 1.1 }}
                                          >
                                             <div className='font-bold text-slate-800 uppercase text-[12px] truncate max-w-[75%]'>
                                                <span>{bTag.title}</span>
                                                {bTag.description && (
                                                   <span className='text-slate-500 font-semibold ml-1'>
                                                      ({bTag.description})
                                                   </span>
                                                )}
                                             </div>
                                             <div className='font-black text-slate-700 text-[12px] uppercase shrink-0'>
                                                {procBadge}
                                             </div>
                                          </div>

                                          {/* Центр: Огромный код для весов */}
                                          <div className='flex flex-col items-center justify-center my-auto text-center'>
                                             <div className='text-[9px] font-bold text-slate-500 uppercase tracking-widest'>
                                                КОД ДЛЯ ВЕСОВ / PLU
                                             </div>
                                             <div
                                                className='font-black text-slate-900 tracking-wider leading-none'
                                                style={{
                                                   fontSize:
                                                      code.length <= 4
                                                         ? '48px'
                                                         : code.length <= 6
                                                           ? '38px'
                                                           : '28px',
                                                }}
                                             >
                                                {code}
                                             </div>
                                          </div>

                                          {/* Нижняя строка: ТопФиш + цена */}
                                          <div
                                             className='flex items-center justify-between border-t border-slate-300 pt-1 text-[11px]'
                                             style={{ lineHeight: 1.1 }}
                                          >
                                             <div className='font-extrabold text-slate-400 tracking-wider uppercase'>
                                                ТОПФИШ
                                             </div>
                                             <div className='font-bold text-slate-800'>
                                                <span>
                                                   {getEffectivePrices(bTag).mainPrice}{' '}
                                                   {bTag.currency || '₽'}
                                                </span>
                                                {cleanWeight && (
                                                   <span className='text-slate-500 font-medium ml-1'>
                                                      / {cleanWeight}
                                                   </span>
                                                )}
                                             </div>
                                          </div>
                                       </div>
                                    )
                                 })}
                              </div>
                           </div>
                        )
                     }
                  }

                  return pages
               })()}
            </div>
         </div>
      </div>
   )
}
