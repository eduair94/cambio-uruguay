// La última proyección de escenarios de una moneda, con sus correcciones y la calibración
// (job `currency-scenarios`). Proyección campo por campo en utils/scenarioPublic.ts.
import { connectDb } from '../../utils/db'
import { ScenarioEvaluationModel } from '../../models/ScenarioEvaluation'
import { ScenarioForecastModel } from '../../models/ScenarioForecast'
import { ScenarioMetaModel } from '../../models/ScenarioMeta'
import { montevideoToday } from '../../../utils/blog'
import { SCENARIO_CORRECTIONS_SHOWN, toPublicScenario } from '../../../utils/scenarioPublic'

export default defineCachedEventHandler(
  async event => {
    const currency = (getRouterParam(event, 'currency') ?? '').toUpperCase()
    if (!/^[A-Z]{3}$/.test(currency)) {
      throw createError({ statusCode: 400, statusMessage: 'Invalid currency' })
    }
    await connectDb()
    const today = montevideoToday()
    const [forecast, evaluations, meta] = await Promise.all([
      ScenarioForecastModel.findOne({ currency, date: { $lte: today } })
        .sort({ date: -1 })
        .lean(),
      ScenarioEvaluationModel.find({ currency, correction: { $ne: null } })
        .sort({ date: -1, lag: 1 })
        .limit(SCENARIO_CORRECTIONS_SHOWN)
        .lean(),
      ScenarioMetaModel.findOne({ currency }).lean(),
    ])
    return toPublicScenario(forecast, evaluations, meta, today)
  },
  {
    maxAge: 60 * 30,
    staleMaxAge: 60 * 60 * 6,
    name: 'scenarios',
    getKey: event => (getRouterParam(event, 'currency') ?? '').toUpperCase(),
  }
)
