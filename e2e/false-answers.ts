import type { Page } from '@playwright/test';

/** One field of a protobuf message: its number, then a text, a number or another message. */
type Field = [number: number, value: string | number | Buffer];

const varint = (value: number): number[] =>
  value < 128 ? [value] : [(value % 128) + 128, ...varint(Math.floor(value / 128))];

/** The bytes of a protobuf message. The numbers of the fields are the ones of the `.proto` file. */
export const message = (...fields: Field[]): Buffer =>
  Buffer.concat(
    fields.map(([number, value]) => {
      if (typeof value === 'number') return Buffer.from([...varint(number * 8), ...varint(value)]);
      const bytes = Buffer.from(value);
      return Buffer.concat([Buffer.from([...varint(number * 8 + 2), ...varint(bytes.length)]), bytes]);
    }),
  );

/**
 * A false answer to one gRPC method, in this page only. For what a local server does not have: a
 * marketplace, or a Git repository.
 */
export const answer = (page: Page, method: string, response: Buffer) => {
  const trailer = Buffer.from('grpc-status:0\r\n');
  const frame = (flag: number, bytes: Buffer) => {
    const head = Buffer.alloc(5);
    head[0] = flag;
    head.writeUInt32BE(bytes.length, 1);
    return Buffer.concat([head, bytes]);
  };
  const body = Buffer.concat([frame(0, response), frame(0x80, trailer)]).toString('base64');
  return page.route(new RegExp(`/${method}$`), route =>
    route.fulfill({ contentType: 'application/grpc-web-text', body }),
  );
};
