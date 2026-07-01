declare module 'mapshaper' {
  export function applyCommands(
    commands: string,
    input: Record<string, string | Buffer | object>,
  ): Promise<Record<string, Buffer>>
}
