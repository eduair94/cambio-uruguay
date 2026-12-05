import axios from 'axios'
import fs from 'fs'

/** "Shared Proxies 2", the subaccount the old v2 auth= key belonged to. */
const DEFAULT_SUBACCOUNT_ID = '78dea9e0-f10b-4e87-b5df-8a5b7603ee10'

/** v4 `credential_format=2` line: user:pass@ip:port */
const CREDENTIAL_LINE = /^[^:@\s]+:[^@\s]+@[\d.]+:\d+$/

/**
 * SOCKS5 pool from ProxyScrape's datacenter-shared list (v4 account API).
 *
 * Entries are `user:pass@ip:port`: they authenticate from any server IP, so
 * the scrapers do not depend on the box being on the dashboard whitelist.
 * Every consumer hands the URL to an in-process SocksProxyAgent; never log a
 * whole proxy URL. The cache file (proxy_scrape.json) is git-ignored.
 */
export class ProxyFileService {
  private static instance: ProxyFileService

  file = 'proxy_scrape.json'

  private currentProxyIndex = 0

  public static getInstance() {
    if (!this.instance) this.instance = new ProxyFileService()
    return this.instance
  }

  private constructor() {
    console.log('Start Proxy Service')
  }

  public getProxyFileDate() {
    try {
      const proxyObj = JSON.parse(fs.readFileSync(this.file, 'utf-8'))
      const proxies = new Date(proxyObj.date)
      return proxies
    } catch {
      return null
    }
  }

  public getProxiesFile() {
    try {
      const proxyObj = JSON.parse(fs.readFileSync(this.file, 'utf-8'))
      const proxies = proxyObj.proxies as string[]
      return proxies
    } catch {
      return []
    }
  }

  public saveProxiesFile(proxies: string[]) {
    const json = { date: new Date(), proxies }
    fs.writeFileSync(this.file, JSON.stringify(json))
  }

  public async getProxies(): Promise<string[]> {
    try {
      const proxyDate = this.getProxyFileDate()
      // If last date is 10 minutes ago or less throw error so it gets the proxies from the file
      if (proxyDate && Date.now() - proxyDate.getTime() < 10 * 60 * 1000) {
        return this.getProxiesFile()
      }
      const proxies = await this.getProxiesApi()
      if (proxies && proxies.length) this.saveProxiesFile(proxies)
      return proxies
    } catch (e) {
      console.error(e?.response?.data || e.message)
      return this.getProxiesFile()
    }
  }

  public async getRandomProxy() {
    const proxies = await this.getProxies()
    console.log('Total proxies', proxies.length)
    const randomIndex = Math.floor(Math.random() * proxies.length)
    const random: string = proxies[randomIndex]
    if (!random) return ''
    return `socks5://${random}`
  }

  public async getNextProxy() {
    const proxies = await this.getProxies()
    if (proxies.length === 0) return ''

    const proxy = proxies[this.currentProxyIndex]
    this.currentProxyIndex = (this.currentProxyIndex + 1) % proxies.length

    if (!proxy) return ''
    return `socks5://${proxy}`
  }

  /**
   * `user:pass@ip:port` lines. The account token (PROXYSCRAPE_API_TOKEN) is read
   * at call time; PROXYSCRAPE_SUBACCOUNT_ID picks another subaccount.
   */
  public async getProxiesApi(): Promise<string[]> {
    const token = process.env.PROXYSCRAPE_API_TOKEN
    if (!token) throw new Error('PROXYSCRAPE_API_TOKEN not set')
    const subaccountId = process.env.PROXYSCRAPE_SUBACCOUNT_ID || DEFAULT_SUBACCOUNT_ID
    const url = `https://api.proxyscrape.com/v4/account/${subaccountId}/datacenter_shared/proxy-list`
    const params = {
      type: 'getproxies',
      protocol: 'socks',
      format: 'credentials',
      credential_format: 2,
    }
    // Bounded because this runs inside a scraper's slice of the sync loop: an
    // unbounded refresh stalls that origin, and the whole point of the cached-file
    // fallback in getProxies() is that it can be reached when this call fails.
    const res = await axios.get<string>(url, {
      headers: { 'api-token': token },
      params,
      responseType: 'text',
      timeout: 10_000,
    })
    return String(res.data)
      .split('\n')
      .map((el) => el.trim())
      .filter((el) => CREDENTIAL_LINE.test(el))
  }
}
