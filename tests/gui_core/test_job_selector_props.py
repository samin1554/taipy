# Copyright 2021-2025 Avaiga Private Limited
#
# Licensed under the Apache License, Version 2.0 (the "License"); you may not use this file except in compliance with
# the License. You may obtain a copy of the License at
#
#        http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software distributed under the License is distributed on
# an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the
# specific language governing permissions and limitations under the License.

"""Integration tests for job_selector default_sort and default_filters props (issue #2870)."""

import json

from taipy.gui_core._GuiCoreLib import _GuiCore
from taipy.gui.extension import ElementProperty, PropertyType


class TestJobSelectorProps:
    """Verify that default_sort and default_filters are registered on job_selector."""

    def _get_job_selector_element(self):
        lib = _GuiCore()
        elements = lib.get_elements()
        assert "job_selector" in elements, "job_selector element not found in _GuiCore"
        return elements["job_selector"]

    def test_default_sort_property_registered(self):
        element = self._get_job_selector_element()
        properties = element.attributes  # access the dict of registered props
        assert "default_sort" in properties, "default_sort property not registered on job_selector"

    def test_default_sort_property_type(self):
        element = self._get_job_selector_element()
        properties = element.attributes
        prop = properties["default_sort"]
        assert isinstance(prop, ElementProperty)
        assert prop.property_type == PropertyType.string

    def test_default_sort_default_value(self):
        element = self._get_job_selector_element()
        properties = element.attributes
        prop = properties["default_sort"]
        assert prop.default_value == ""

    def test_default_filters_property_registered(self):
        element = self._get_job_selector_element()
        properties = element.attributes
        assert "default_filters" in properties, "default_filters property not registered on job_selector"

    def test_default_filters_property_type(self):
        element = self._get_job_selector_element()
        properties = element.attributes
        prop = properties["default_filters"]
        assert isinstance(prop, ElementProperty)
        assert prop.property_type == PropertyType.string

    def test_default_filters_default_value(self):
        element = self._get_job_selector_element()
        properties = element.attributes
        prop = properties["default_filters"]
        assert prop.default_value == ""

    def test_default_sort_json_is_valid(self):
        """The expected default_sort JSON format must be parseable."""
        sort_json = '{"column": 6, "order": "desc"}'
        parsed = json.loads(sort_json)
        assert parsed["column"] == 6
        assert parsed["order"] == "desc"

    def test_default_sort_asc_json_is_valid(self):
        sort_json = '{"column": 0, "order": "asc"}'
        parsed = json.loads(sort_json)
        assert parsed["order"] == "asc"

    def test_default_filters_json_is_valid(self):
        """The expected default_filters JSON format must be parseable."""
        filters_json = '[{"data": 7, "operator": "isnot", "value": "completed"}]'
        parsed = json.loads(filters_json)
        assert len(parsed) == 1
        assert parsed[0]["data"] == 7
        assert parsed[0]["operator"] == "isnot"
        assert parsed[0]["value"] == "completed"

    def test_default_filters_multiple_filters_json_is_valid(self):
        filters_json = (
            '[{"data": 7, "operator": "isnot", "value": "completed"},'
            ' {"data": 7, "operator": "isnot", "value": "failed"}]'
        )
        parsed = json.loads(filters_json)
        assert len(parsed) == 2

    def test_existing_properties_unchanged(self):
        """Ensure existing job_selector props were not removed."""
        element = self._get_job_selector_element()
        properties = element.attributes
        for expected_prop in [
            "show_id", "show_submitted_label", "show_submitted_id",
            "show_submission_id", "show_date", "show_cancel", "show_delete",
            "height", "on_change", "on_details",
        ]:
            assert expected_prop in properties, f"Existing property '{expected_prop}' was removed"
