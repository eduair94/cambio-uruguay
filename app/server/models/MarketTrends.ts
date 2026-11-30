import mongoose, { Schema } from 'mongoose'
import type {
  MarketTrendDoc,
  MarketTrendReport,
  MarketTrendSummary,
} from '../../utils/marketTrends'

// Written by the backend job currency-market-trends (classes/markettrends/store.ts); read-only here.
const options = { autoCreate: false, autoIndex: false, strict: false }
export const MarketTrendModel =
  (mongoose.models.MarketTrend as mongoose.Model<MarketTrendDoc>) ||
  mongoose.model<MarketTrendDoc>(
    'MarketTrend',
    new Schema({ key: String }, options),
    'markettrends'
  )
export const MarketTrendMetaModel =
  (mongoose.models.MarketTrendMeta as mongoose.Model<MarketTrendSummary>) ||
  mongoose.model<MarketTrendSummary>(
    'MarketTrendMeta',
    new Schema({ key: String }, options),
    'markettrendmetas'
  )
export const MarketTrendReportModel =
  (mongoose.models.MarketTrendReport as mongoose.Model<MarketTrendReport>) ||
  mongoose.model<MarketTrendReport>(
    'MarketTrendReport',
    new Schema({ key: String }, options),
    'markettrendreports'
  )
