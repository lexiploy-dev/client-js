# Builds @lexiploy/client and runs its tests fully offline:
#   docker build -f .oss-scanner/Dockerfile -t oss-client-js .
#   docker run --rm --network none oss-client-js            # runs npm test
# The library has no dependencies, so nothing is downloaded after the base image.
FROM node:22-bookworm-slim
WORKDIR /src
COPY . .
ENV CI=true NO_UPDATE_NOTIFIER=1 npm_config_update_notifier=false npm_config_offline=true
CMD ["npm", "test"]
