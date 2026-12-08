import {test} from "node:test";
import assert from "node:assert/strict";
import {createSandboxDocument,contentBounds} from "./model";
import {sandboxInsertionBounds} from "./insertionBounds";
import type {SandboxPublisherHeader} from "./publisherHeader";

test("new objects on imported pages clear the actual header without changing existing geometry",()=>{
 const d=createSandboxDocument();d.pageMaster.contentY=27.36/72;d.header={insideHeight:54,frontHeight:172.8} as SandboxPublisherHeader;
 const before=JSON.stringify(d),area=contentBounds(d),next=sandboxInsertionBounds(d);
 assert.equal(next.y,57);assert.equal(next.y+next.height,area.y+area.height);assert.equal(next.x,area.x);assert.equal(next.width,area.width);assert.equal(JSON.stringify(d),before);
 d.pageKind="front";assert.equal(sandboxInsertionBounds(d).y,175.8);
});

test("normal reservations and pages without visible header artwork retain their existing insertion bounds",()=>{
 const d=createSandboxDocument();assert.deepEqual(sandboxInsertionBounds(d),contentBounds(d));
 d.header={insideHeight:54,frontHeight:172.8} as SandboxPublisherHeader;assert.deepEqual(sandboxInsertionBounds(d),contentBounds(d));
 d.pageMaster.contentY=27.36/72;d.headerMode="reserved";assert.deepEqual(sandboxInsertionBounds(d),contentBounds(d));
});
