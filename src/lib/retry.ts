/** Falhas em que a consulta nem chegou a sair: repetir não duplica nada */
const NOT_SENT = /Timed out fetching a new connection|Can't reach database server|Error in connector: Error creating a database connection/;

/**
 * A Vercel pausa o site entre os acessos. Se ele acorda no meio da abertura de uma conexão com o banco, o prazo
 * já estourou e a primeira consulta falha na hora. Use na primeira consulta de cada acesso.
 */
export async function retryConnection<T>(query: () => Promise<T>, tries = 3): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await query();
    } catch (e) {
      if (i >= tries || !NOT_SENT.test(String((e as Error)?.message))) throw e;
      await new Promise((r) => setTimeout(r, 200 * i));
    }
  }
}
