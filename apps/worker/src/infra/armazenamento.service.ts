import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** Guarda os arquivos originais das edições em um S3 compatível (prova e reprocessamento). */
@Injectable()
export class ArmazenamentoService implements OnModuleInit {
  private readonly cliente: S3Client;
  private readonly bucket: string;

  constructor(config: ConfigService) {
    this.bucket = config.get('S3_BUCKET', 'edicoes');
    this.cliente = new S3Client({
      endpoint: config.get('S3_ENDPOINT', 'http://localhost:8333'),
      region: config.get('S3_REGIAO', 'us-east-1'),
      forcePathStyle: true,
      credentials: {
        accessKeyId: config.get('S3_CHAVE', 'radar'),
        secretAccessKey: config.get('S3_SEGREDO', 'radar'),
      },
    });
  }

  async onModuleInit() {
    try {
      await this.cliente.send(new HeadBucketCommand({ Bucket: this.bucket }));
    } catch {
      await this.cliente.send(new CreateBucketCommand({ Bucket: this.bucket }));
    }
  }

  async salvar(caminho: string, conteudo: Uint8Array, tipo: string) {
    await this.cliente.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: caminho,
        Body: conteudo,
        ContentType: tipo,
      }),
    );
  }

  async ler(caminho: string): Promise<Uint8Array> {
    const resposta = await this.cliente.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: caminho }),
    );
    return resposta.Body!.transformToByteArray();
  }
}
