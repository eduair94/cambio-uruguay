import { hasNullByte } from '../../utils/nullByte'
import { rawRequestPath } from '../utils/rawRequestPath'

export default defineEventHandler(event => {
  if (hasNullByte(rawRequestPath(event)))
    throw createError({ statusCode: 400, statusMessage: 'Bad Request' })
})
