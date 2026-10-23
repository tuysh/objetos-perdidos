// Una señal: avisa a quien esté conectado cuando pasa algo, dentro del mismo lado (servidor o
// cliente). Es como un BindableEvent, pero con el tipo de sus argumentos y sin copiar las tablas.
//
// Los oyentes corren en el orden en que se conectaron, cada uno en su propio hilo y un momento
// después de `fire` (como un BindableEvent): un oyente que falla o espera no frena a los demás.
//
//   const DayStarted = new Signal<[day: number]>();
//   DayStarted.connect((day) => print(day));
//   DayStarted.fire(3);

export interface Connection {
  disconnect: () => void;
}

export class Signal<Args extends unknown[] = []> {
  private listeners: Array<(...args: Args) => void> = [];

  connect(listener: (...args: Args) => void): Connection {
    this.listeners.push(listener);
    return {
      disconnect: () => {
        const index = this.listeners.indexOf(listener);
        if (index >= 0) {
          this.listeners.remove(index);
        }
      },
    };
  }

  fire(...args: Args): void {
    for (const listener of [
      ...this.listeners,
    ]) {
      task.defer(listener, ...args);
    }
  }
}
