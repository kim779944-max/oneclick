# KTS 원클릭 — 카카오 Be My Agent 플랫폼 호스팅용 MCP 서버 (Streamable HTTP)
# Node 내장 모듈만 사용(의존성 0개 · npm install 없음) · 외부 API 0 · 사용자 입력 저장 0 · 읽기 전용 안내
#
# Dockerfile 경로: kakao-mcp/Dockerfile
# 빌드 컨텍스트가 저장소 루트(kakao-mcp/... 가 보임)든 Dockerfile 폴더(kakao-mcp/ 자체)든
# 둘 다 빌드되도록 소스를 찾아 /out 으로 모은다(1단계에서만 읽고 최종 이미지에는 2파일만 복사).
FROM node:22-alpine AS src

COPY . /ctx
RUN set -eu; \
    if [ -f /ctx/kakao-mcp/server.mjs ]; then SRC=/ctx/kakao-mcp; \
    elif [ -f /ctx/server.mjs ]; then SRC=/ctx; \
    else echo "server.mjs not found in build context"; exit 1; fi; \
    mkdir -p /out; \
    cp "$SRC/server.mjs" "$SRC/package.json" /out/

FROM node:22-alpine

ENV NODE_ENV=production \
    PORT=8000

WORKDIR /app

COPY --from=src /out/package.json ./package.json
COPY --from=src /out/server.mjs ./server.mjs

# 런타임에 쓰지 않는 npm·npx·corepack 삭제 — node:22-alpine 의 npm 이 들고 있는 취약 패키지
# (cross-spawn, CVE-2026-137199 Critical) 제거. 서버는 node 내장 모듈만 쓰므로 npm 이 필요 없다.
RUN rm -rf /usr/local/lib/node_modules \
           /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
           /usr/local/include/node /usr/local/share/man \
           /root/.npm /home/node/.npm /home/node/.cache \
    && chown -R node:node /app \
    && ! find / -xdev -iname '*cross-spawn*' -print -quit 2>/dev/null | grep -q .

USER node

EXPOSE 8000

# 로컬 루프백 헬스체크만 (외부 통신 없음 · fetch 미사용, node:http 만 사용)
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD node -e "require('node:http').get({host:'127.0.0.1',port:process.env.PORT||8000,path:'/health',timeout:4000},r=>{r.resume();process.exit(r.statusCode===200?0:1)}).on('error',()=>process.exit(1))"

CMD ["node", "server.mjs"]
