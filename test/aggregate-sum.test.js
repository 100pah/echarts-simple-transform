/*
 * Licensed to the Apache Software Foundation (ASF) under one
 * or more contributor license agreements.  See the NOTICE file
 * distributed with this work for additional information
 * regarding copyright ownership.  The ASF licenses this file
 * to you under the Apache License, Version 2.0 (the
 * "License"); you may not use this file except in compliance
 * with the License.  You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing,
 * software distributed under the License is distributed on an
 * "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
 * KIND, either express or implied.  See the License for the
 * specific language governing permissions and limitations
 * under the License.
 */

'use strict';

const assert = require('assert');
const path = require('path');
const { aggregate } = require(path.join(__dirname, '..', 'dist', 'ecSimpleTransform.js'));

function mockUpstream(dimensions, rows) {
    const dimIndex = {};
    dimensions.forEach((name, i) => { dimIndex[name] = i; });
    return {
        count() {
            return rows.length;
        },
        getDimensionInfo(dim) {
            const index = typeof dim === 'number' ? dim : dimIndex[dim];
            if (index == null) {
                return null;
            }
            return { index, name: dimensions[index] };
        },
        retrieveValue(dataIndex, dimIdx) {
            return rows[dataIndex][dimIdx];
        }
    };
}

function sumBy(dimensions, rows, from, groupBy) {
    const result = aggregate.transform({
        upstream: mockUpstream(dimensions, rows),
        config: {
            resultDimensions: [
                { from, method: 'sum' },
                { from: groupBy }
            ],
            groupBy
        }
    });
    const map = {};
    result.data.forEach(line => {
        map[line[1]] = line[0];
    });
    return map;
}

function run() {
    // #1: singleton groups must keep the only value, not 0.
    const singles = sumBy(
        ['value', 'tag'],
        [[12, 'AA'], [51, 'BB']],
        'value',
        'tag'
    );
    assert.strictEqual(singles.AA, 12);
    assert.strictEqual(singles.BB, 51);

    // Multi-row groups must include the first row (not skip it as the old
    // `return 0` seed did).
    const grouped = sumBy(
        ['aa', 'tag'],
        [[12, 'AA'], [21, 'AA'], [51, 'BB'], [71, 'BB']],
        'aa',
        'tag'
    );
    assert.strictEqual(grouped.AA, 33);
    assert.strictEqual(grouped.BB, 122);

    // #6: numeric strings must add as numbers, not concatenate.
    const bills = sumBy(
        ['billAmount', 'billMonth'],
        [
            ['400', 'Mar'],
            ['100', 'Mar'],
            ['500', 'Mar'],
            ['10', 'April'],
            ['200', 'April'],
            ['148', 'August']
        ],
        'billAmount',
        'billMonth'
    );
    assert.strictEqual(bills.Mar, 1000);
    assert.strictEqual(bills.April, 210);
    assert.strictEqual(bills.August, 148);

    console.log('aggregate-sum tests passed');
}

run();
