export enum NodeKind {
  SERVICE = 'service',
  RDS = 'rds',
  DATABASE = 'database',
  CACHE = 'cache',
  MESSAGE_QUEUE = 'message-queue',
}

export const SQL_ENGINES = [
  'postgres',
  'postgresql',
  'mysql',
  'mariadb',
  'mssql',
  'sqlserver',
  'oracle',
  'sqlite',
] as const;

export const NODE_PROPERTIES = {
  KIND: 'kind',
  PUBLIC_EXPOSED: 'publicExposed',
  ENGINE: 'engine',
  VULNERABILITIES: 'vulnerabilities',
} as const;

export enum FilterKey {
  PUBLIC_START = 'public-start',
  SINK_END = 'sink-end',
  VULNERABLE_ROUTE = 'vulnerable-route',
}
