import base64
import struct
import unittest
import zlib
import csv
import io
from unittest.mock import patch
from scripts.table_import import normalize, parse_wps_sheets, valid_url, tencent_rows, wire


def varint(n):
    output = bytearray()
    while n > 127:
        output.append((n & 127) | 128)
        n >>= 7
    output.append(n)
    return bytes(output)


def field(key, value):
    if isinstance(value, int):
        return varint(key << 3) + varint(value)
    return varint((key << 3) | 2) + varint(len(value)) + value


class TableTests(unittest.TestCase):
    def test_realistic_codes_with_repeated_panels(self):
        rows = [['AR57', 'T1', '65W', '满改', 'AR57突击步枪-烽火地带-6M5S41G007U5RA0FQKGFJ', 'MK4', 'T0', '50W', '满改腰射', 'MK4冲锋枪-烽火地带-6L6G01G00B5F1EC0CC9I8']]
        builds = normalize(rows)
        self.assertEqual(len(builds), 2)
        self.assertEqual(builds[0]['weapon'], 'AR57')
        self.assertEqual(builds[1]['price'], '50W')
        self.assertEqual(builds[1]['style'], '满改腰射')
        self.assertEqual(normalize(rows)[0]['id'], builds[0]['id'])
        with self.assertRaises(ValueError):
            normalize([['abcdefg', 'description', 'javascript']])

    def test_sparse_protobuf_cells(self):
        pool = field(1, field(1, '枪械代码'.encode())) + field(1, field(1, b'AR57'))
        cell = field(1, 8) + field(2, 4) + field(3, field(1, 4) + field(2, field(1, 1)))
        packet = field(1, field(5, field(19, field(5, pool) + field(6, cell))))
        rows = tencent_rows(base64.b64encode(zlib.compress(packet)))
        self.assertEqual(rows, [['', '', '', '', 'AR57']])
        with self.assertRaises(ValueError):
            wire(b'\x0a\x09a')

    def test_public_kdocs_workbook_four_sheets_and_boundaries(self):
        sheets = [
            {'name':'烽火地带','tsv':'\t\t\t\t\t\t\n步枪\t\t\t\t\t\t\n\t\t\t\tAN94\t30W满改\tA1B2C3D4E5F6G7H8I9J0\n\t\t\t\t\t\tB1C2D3E4F5G6H7I8J9K0'},
            {'name':'全面战场','tsv':'MDR\tC1D2E3F4G5H6I7J8K9L0\t30稳固'},
            {'name':'高手版','tsv':'M14\tD1E2F3G4H5I6J7K8L9M0\t红点'},
            {'name':'黑潮爆破','tsv':'\t\t\t\tMDR\tA1B2C3D4E5F6G7H8I9J0\t4340\t30稳定'},
        ]
        builds, warnings = parse_wps_sheets(sheets)
        self.assertEqual({b['mode'] for b in builds}, {'烽火地带','全面战场','高操控方案','黑潮爆破'})
        self.assertFalse(any(b['weapon'] == 'B1C2D3E4F5G6H7I8J9K0' for b in builds))
        self.assertTrue(all(len(b['code']) == 20 for b in builds))
        bad = [{'name':'烽火地带','tsv':'步枪\t\t\t\t汤姆逊   冲锋枪\tX\t123456789012345678901'}]
        with self.assertRaises(ValueError):
            parse_wps_sheets(bad)

    def test_block_private_and_wrong_targets(self):
        for url in ('http://docs.qq.com/sheet/a', 'https://example.com/a', 'https://docs.qq.com.evil.test/a', 'https://user:pass@docs.qq.com/a', 'https://docs.qq.com:8000/a'):
            with self.assertRaises(ValueError):
                valid_url(url)
        with patch('socket.getaddrinfo', return_value=[(2, 1, 6, '', ('127.0.0.1', 443))]):
            with self.assertRaises(ValueError):
                valid_url('https://docs.qq.com/sheet/a')


if __name__ == '__main__':
    unittest.main()
