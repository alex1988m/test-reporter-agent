declare namespace NodeJS {
  interface ProcessEnv {
    DB_URI: string;
    MODEL: 'MINILML12' | 'MINILM' | 'RERANKER';
    QUERY: string;
    EMB_NUM: string;
    RES_NUM: string;
    FOLDER: string;
    RP_TOKEN: string;
    RP_URL: string;
    RP_PROJECT: string;
  }
}
