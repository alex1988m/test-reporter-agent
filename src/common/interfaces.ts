export interface IWriter<TInput, TOutput = void> {
  write(data: TInput): Promise<TOutput>;
}