import { useState } from 'react';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Platform } from 'react-native';

export interface DateTimePickerOptions {
  mode?: 'date' | 'time';
  minimumDate?: Date;
  maximumDate?: Date;
}

export const useDateTimePicker = (options?: DateTimePickerOptions) => {
  const [show, setShow] = useState(false);
  const [mode, setMode] = useState<'date' | 'time'>(options?.mode || 'date');
  const [date, setDate] = useState(new Date());

  const handleDateChange = (event: any, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setShow(false);
    }

    if (selectedDate) {
      setDate(selectedDate);
    }
  };

  const showPicker = (pickerMode: 'date' | 'time' = 'date') => {
    setMode(pickerMode);
    setShow(true);
  };

  const hidePicker = () => {
    setShow(false);
  };

  return {
    date,
    setDate,
    show,
    mode,
    showPicker,
    hidePicker,
    handleDateChange,
  };
};
