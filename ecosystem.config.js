module.exports = {
  apps: [
    {
      name: 'upgadminka',
      script: '.next/standalone/server.js',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        HOSTNAME: '0.0.0.0',
      },
    },
  ],
};
