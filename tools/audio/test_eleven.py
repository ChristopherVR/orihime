"""Offline tests for studio verification. No CLI requests or synthesis."""
import json
from pathlib import Path
import tempfile
from unittest import TestCase, main
from unittest.mock import patch

import eleven


class Studio(TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.temp = Path(tmp.name)
        self.row = {'id':'test-line','who':'maro'}
        self.words = '[firm] Juno, open a channel.'
        self.path = self.temp / ('test-line-' + eleven.take_id(eleven.ROSTER['maro'],self.words) + '.wav')
        self.job = (self.row, self.words, self.path)

    def test_source_pinned_before_install(self):
        self.path.write_bytes(b'First take')
        approved = eleven.receipt(*self.job)
        locked = {self.row['id']:approved}
        self.assertEqual(eleven.verify_source(self.job,locked),approved)
        self.path.write_bytes(b'Different recording, same file name')
        with self.assertRaisesRegex(ValueError,'raw recording'):
            eleven.verify_source(self.job,locked)
        # A new receipt must never override an already approved take.
        self.path.with_suffix('.json').write_text(json.dumps(eleven.receipt(*self.job)))
        with self.assertRaisesRegex(ValueError,'raw recording'):
            eleven.verify_source(self.job,locked)

    def test_unreleased_recording_needs_its_own_receipt(self):
        self.path.write_bytes(b'New take')
        with self.assertRaisesRegex(ValueError,'receipt'):
            eleven.verify_source(self.job,{})
        correct=eleven.receipt(*self.job)
        self.path.with_suffix('.json').write_text(json.dumps(correct))
        self.assertEqual(eleven.verify_source(self.job,{}),correct)
        with self.assertRaisesRegex(ValueError,'wrong recording'):
            eleven.verify_source(({**self.row,'who':'juno'},self.words,self.path),{})

    def test_no_cli_charge_for_invalid_job_or_over_limit(self):
        with patch.object(eleven,'CACHE',self.temp), patch.object(eleven,'cli') as cli, \
                patch.object(eleven,'usage',return_value=(100,500)):
            with self.assertRaisesRegex(ValueError,'wrong recording'):
                eleven.record([(self.row,'Changed line',self.path)],500)
            with self.assertRaisesRegex(SystemExit,'Credit limit'):
                eleven.record([self.job],len(self.words)-1)
            cli.assert_not_called()


if __name__=='__main__':
    main()
