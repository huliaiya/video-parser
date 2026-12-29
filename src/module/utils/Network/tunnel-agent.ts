/**
 * HTTPS CONNECT 隧道 Agent。
 *
 * Instagram 对普通 axios（含其自身的 proxy 配置）会回 429 并跳登录页，换成裸 http CONNECT 隧道
 * + 手工 tls.connect 建链则正常返回 200，所以这里单开一条隧道供 Instagram 抓页使用，
 * 不动其它平台的请求路径。
 */
import http from 'node:http'
import https from 'node:https'
import tls from 'node:tls'
import type { AxiosProxyConfig } from 'axios'
import type { ResolvedProxy } from '@/types/config'

const PROXY_AUTH_PREFIX = 'Basic '

const proxyAuthHeader = (proxy: AxiosProxyConfig): string | undefined => {
  const username = proxy.auth?.username ?? ''
  const password = proxy.auth?.password ?? ''
  if (!username && !password) return undefined
  return `${PROXY_AUTH_PREFIX}${Buffer.from(`${username}:${password}`).toString('base64')}`
}

/**
 * 建一个经 HTTP 代理 CONNECT 隧道的 https.Agent。
 *
 * 只对 https 目标有意义（CONNECT host:443），调用方还得传 `proxy: false`，
 * 否则 axios 会再套一层它自己的 proxy 处理，两条路互相打架。
 */
export const createConnectTunnelAgent = (proxy: AxiosProxyConfig): https.Agent => {
  const proxyHost = String(proxy.host)
  const proxyPort = Number(proxy.port)
  const authorization = proxyAuthHeader(proxy)

  return new class ConnectTunnelAgent extends https.Agent {
    createConnection (options: tls.ConnectionOptions, callback?: (err: Error | null, socket: tls.TLSSocket) => void): undefined {
      const host = String(options.host ?? options.servername ?? '')
      const port = Number(options.port ?? 443)
      const authority = `${host}:${port}`
      const headers: Record<string, string> = { Host: authority }
      if (authorization) headers['Proxy-Authorization'] = authorization

      const request = http.request({
        host: proxyHost,
        port: proxyPort,
        method: 'CONNECT',
        path: authority,
        headers
      })

      request.once('connect', (response, socket) => {
        if (response.statusCode !== 200) {
          socket.destroy()
          callback?.(new Error(`代理 CONNECT 失败: HTTP ${response.statusCode ?? '未知'}`), undefined as unknown as tls.TLSSocket)
          return
        }
        const tlsSocket = tls.connect({
          socket,
          servername: options.servername ?? host,
          rejectUnauthorized: options.rejectUnauthorized ?? true,
          ALPNProtocols: ['http/1.1']
        }, () => callback?.(null, tlsSocket))
        tlsSocket.once('error', error => callback?.(error, tlsSocket))
      })
      request.once('error', error => callback?.(error, undefined as unknown as tls.TLSSocket))
      request.end()
      return undefined
    }
  }()
}

/**
 * 把插件配置解析出来的 `ResolvedProxy` 转成隧道要的 axios 代理形状。
 * 没开代理时返回 undefined：调用方按「不走隧道」处理，直接用 axios 直连。
 * @param proxy `resolveProxy()` 的结果
 * @returns axios 形状的代理，或 undefined
 */
export const resolveConnectProxy = (proxy: ResolvedProxy | undefined): AxiosProxyConfig | undefined => {
  if (!proxy) return undefined
  return {
    host: proxy.host,
    port: proxy.port,
    protocol: proxy.protocol,
    ...(proxy.auth ? { auth: proxy.auth } : {})
  }
}
