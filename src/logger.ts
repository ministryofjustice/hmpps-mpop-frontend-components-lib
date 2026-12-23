import bunyan from 'bunyan'
import bunyanFormat from 'bunyan-format'

const formatOut = bunyanFormat({ outputMode: 'short' })

const logger = bunyan.createLogger({ name: 'Manage people on probation', stream: formatOut, level: 'warn' })

export default logger
