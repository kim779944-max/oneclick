# KTS 원클릭 — 카카오 Be My Agent 플랫폼 호스팅용 MCP 서버 (Streamable HTTP)
# Node 내장 모듈만 사용(의존성 0개 · npm install 없음) · 외부 API 0 · 사용자 입력 저장 0 · 읽기 전용 안내
#
# Dockerfile 경로: kakao-mcp/Dockerfile — 빌드 컨텍스트는 저장소 루트 기준(COPY kakao-mcp/...)
FROM node:22-alpine

ENV NODE_ENV=production \
    PORT=8000

WORKDIR /app

COPY kakao-mcp/package.json ./package.json
COPY kakao-mcp/server.mjs ./server.mjs

RUN chown -R node:node /app
USER node

EXPOSE 8000

# 로컬 루프백 헬스체크만 (외부 통신 없음 · fetch 미사용, node:http 만 사용)
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD node -e "require('node:http').get({host:'127.0.0.1',port:process.env.PORT||8000,path:'/health',timeout:4000},r=>{r.resume();process.exit(r.statusCode===200?0:1)}).on('error',()=>process.exit(1))"

CMD ["node", "server.mjs"]
