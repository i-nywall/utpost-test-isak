import {describe, it, expect, afterAll} from 'vitest'
import { describe } from "node:test";
import { pool } from "../db/client.js";
import { yoga } from "./server.js"
import { query } from "express";
import { mongo } from '../db/mongo.js';

const graphql = async (query, { variables, token } = {}) => {
  const res = await yoga.fetch('http://utpost/graphql', {
    method: "POST",
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ query, variables })
  });
  return { status: res.status, ...(await res.json()) };
}

afterAll(async () => {
  await pool.end();
  await mongo.close();
})

describe('GraphQL-API:et mot riktig databas', () => {
  it('turlistan: 50 turer med vem som gick - för två databasfrågor, inte 51', async () => {
    const { data, errors } = await graphql(/* GraphQL */ `
      query Turer {
          tours {
              id
              title
              user {
                  displayName
              }
          }
      }
    `);
    expect(errors).toBeUndefined();
    expect(data.tours).toHaveLength(50);
    for (const tour of data.tours) expect(tour.user.displayName).toEqual(expect.any(String));
  });
  it('guide som inte finns ger null', async () => {
    const { data, errors } = await graphql(/* GraphQL */ `
      query Guides {
        guide(slug: "should-not-exist") {
          title
        }
      }
    `);
    expect(errors).toBeUndefined();
    expect(data.guide).toBeNull()
  })

  it('ett fält som inte finns ska ge errors men ändå statuskod 200', async () => {
    const { status, data, errors } = await graphql('{ guides { titel } }');
      expect(status).toBe(200);
      expect(data).toBeUndefined();
      expect(errors[0].message).toContain('Cannot query field "titel"');
  })

  it('createtour utan token nekas', async () => {
    const { data, errors } = await graphql(/* GraphQL */ `
        mutation Tour {
         createTour(input:  {
            title: "a"
            startedAt: "b"
            distanceM: 1
         }) {
           id
         }
        }
    `);
    expect(errors[0].extensions.code).toContain("UNAUTHENTICATED")
    expect(data).toBeNull()
  })
});
