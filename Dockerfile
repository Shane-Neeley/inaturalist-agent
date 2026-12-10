FROM node:24-alpine@sha256:0b019592717d952c939500c73f855a8441f7b6d0b9ad4b4cdcaf086c7de477c4
WORKDIR /opt/inat
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
COPY bin/ bin/
COPY src/ src/
COPY skills/ skills/
USER node
ENTRYPOINT ["node", "/opt/inat/bin/inat.mjs"]
CMD ["mcp"]
