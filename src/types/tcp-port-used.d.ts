declare module 'tcp-port-used' {
  interface TcpPortUsed {
    check(port: number, host?: string): Promise<boolean>;
  }

  const tcpPortUsed: TcpPortUsed;
  export default tcpPortUsed;
}
