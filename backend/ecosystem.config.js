// ============================================================================
// PM2 Ecosystem — Production process manager configuration
// ============================================================================

module.exports = {
  apps: [
    {
      name: 'attendance-api',
      script: 'dist/main.js',
      instances: 'max',
      exec_mode: 'cluster',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        APP_PORT: 3001,
      },
      env_development: {
        NODE_ENV: 'development',
        APP_PORT: 3001,
      },
      error_file: './logs/pm2-error.log',
      out_file: './logs/pm2-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
    },
  ],
};
