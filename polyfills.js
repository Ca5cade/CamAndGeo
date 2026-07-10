import { Buffer } from 'buffer';
import process from 'process';

global.Buffer = Buffer;
global.process = process;

if (!global.btoa) {
    global.btoa = require('base-64').encode;
}
if (!global.atob) {
    global.atob = require('base-64').decode;
}
