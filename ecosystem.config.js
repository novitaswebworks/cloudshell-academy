module.exports = {
  apps: [
    {
      name: 'cloudshell-web',
      script: 'npm',
      args: 'run start',
      env: {
        DOCKER_HOST: 'unix:///var/run/docker.sock'
      }
    },
    {
      name: 'cloudshell-gateway',
      script: 'npm',
      args: 'run gateway',
      env: {
        DOCKER_HOST: 'unix:///var/run/docker.sock'
      }
    },
  ],
};