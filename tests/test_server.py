import unittest

import server


KDOCS_ID = 'tbl_02945b7c4806de6d'


class BundledTableTests(unittest.TestCase):
    def test_bundled_kdocs_table_is_exposed_by_api_registry(self):
        tables = server.table_list()
        table = next((item for item in tables if item.get('id') == KDOCS_ID), None)
        self.assertIsNotNone(table)
        self.assertEqual(table['sourceUrl'], 'https://www.kdocs.cn/l/cjTRH8Q8lsOm')
        self.assertEqual(table['dataUrl'], f'/api/tables/{KDOCS_ID}')

    def test_bundled_kdocs_snapshot_is_available_to_api(self):
        builds = server.table_builds(KDOCS_ID)
        self.assertIsInstance(builds, list)
        self.assertEqual(len(builds), 411)
        self.assertEqual(len({build['id'] for build in builds}), 411)

    def test_unknown_table_is_not_available(self):
        self.assertIsNone(server.table_builds('tbl_deadbeef'))


if __name__ == '__main__':
    unittest.main()
