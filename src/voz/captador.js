// Roda na linha do áudio do navegador: junta o som do microfone e manda para o app em pedaços de uns 20 ms.
class Captador extends AudioWorkletProcessor {
  constructor() {
    super()
    this.bloco = new Float32Array(1024)
    this.cheio = 0
  }
  process([entrada]) {
    const canal = entrada[0]
    if (canal) {
      this.bloco.set(canal, this.cheio)
      this.cheio += canal.length
      if (this.cheio + canal.length > this.bloco.length) {
        this.port.postMessage(this.bloco.slice(0, this.cheio))
        this.cheio = 0
      }
    }
    return true
  }
}
registerProcessor('captador', Captador)
