import { Plugin, Notice, MarkdownView, TFile } from 'obsidian';
import { getDailyNote, getAllDailyNotes, getDailyNoteSettings } from 'obsidian-daily-notes-interface';

import moment, { Moment } from 'moment';
import 'moment/locale/ru';

import * as S from 'strings';

export default class DailyNotesExtPlugin extends Plugin {
	statusBarItem!: HTMLElement;

	getActiveFile(): TFile | null {
		const markdownView = this.app.workspace.getActiveViewOfType(MarkdownView);

		if (!markdownView) return null;

		return markdownView.file;
	}

	isDailyNoteFile(file: TFile | null): boolean {
		if (!file) return false;

		const dailyNoteSettings = getDailyNoteSettings();
		const dailyNoteFolder = dailyNoteSettings.folder ?? '';

		return file.path.startsWith(dailyNoteFolder + '/') && file.path.endsWith('.md');
	}

	getDailyNoteDate(file: TFile | null): Moment | null {
		if (!file) return null;

		const dailyNoteSettings = getDailyNoteSettings();
		const dailyNoteFormat = dailyNoteSettings.format ?? 'YYYY-MM-DD';

		const dailyNoteFolder = dailyNoteSettings.folder ?? '';
		const relativePath = file.path.substring(dailyNoteFolder.length + 1);
		const nameWithoutExt = relativePath.slice(0, -3);

		const date = moment(nameWithoutExt, dailyNoteFormat, true);

		if (date.isValid()) return date;

		return null;
	}

	async openDailyNote(date: Moment, newLeaf: boolean): Promise<boolean> {
		const dailyNote = getDailyNote(date, getAllDailyNotes());

		if (dailyNote) {
			try {
				const leaf = this.app.workspace.getLeaf(newLeaf);

				if (!leaf) return false;

				await leaf.openFile(dailyNote);

				return true;
			} catch {
				return false;
			}
		}

		return false;
	}

	async handlePrevYearNote(): Promise<void> {
		const file = this.getActiveFile();

		if (!this.isDailyNoteFile(file)) {
			new Notice(S.ERROR_NOT_DAILY);
			return;
		}

		const date = this.getDailyNoteDate(file);

		if (date) {
			const target = date.clone();

			if (target.isLeapYear() && target.month() == 1 && target.date() == 29) {
				target.subtract(4, 'years');
			} else {
				target.subtract(1, 'years');
			}

			if (!await this.openDailyNote(target, true)) {
				new Notice(S.ERROR_PREV_YEAR_NOTE_NOT_EXISTS);
			}
		} else {
			new Notice(S.ERROR_FILENAME_FORMAT);
		}
	}

	async handlePrevNote(): Promise<void> {
		const file = this.getActiveFile();

		if (!this.isDailyNoteFile(file)) {
			new Notice(S.ERROR_NOT_DAILY);
			return;
		}

		const date = this.getDailyNoteDate(file);

		if (date) {
			const target = date.clone();

			target.subtract(1, 'days');

			if (!await this.openDailyNote(target, false)) {
				new Notice(S.ERROR_PREV_NOTE_NOT_EXISTS);
			}
		} else {
			new Notice(S.ERROR_FILENAME_FORMAT);
		}
	}

	async handleNextNote(): Promise<void> {
		const file = this.getActiveFile();

		if (!this.isDailyNoteFile(file)) {
			new Notice(S.ERROR_NOT_DAILY);
			return;
		}

		const date = this.getDailyNoteDate(file);

		if (date) {
			const target = date.clone();

			target.add(1, 'days');

			if (!await this.openDailyNote(target, false)) {
				new Notice(S.ERROR_NEXT_NOTE_NOT_EXISTS);
			}
		} else {
			new Notice(S.ERROR_FILENAME_FORMAT);
		}
	}

	handleFileOpen(): void {
		const file = this.getActiveFile();

		if (!this.isDailyNoteFile(file)) {
			this.statusBarItem.setText('');
			return;
		}

		const date = this.getDailyNoteDate(file);

		if (date) {
			this.statusBarItem.setText(date.format('dddd'));
		} else {
			this.statusBarItem.setText('');
		}
	}

	async onload() {
		this.statusBarItem = this.addStatusBarItem();

		const lang = window.localStorage.getItem('language');

		if (lang === 'ru') moment.locale(lang);
		else moment.locale('en');

		this.addRibbonIcon('calendar-clock', S.BUTTON_PREV_YEAR_NOTE, () => this.handlePrevYearNote());

		this.addCommand({
			id: 'daily-notes-ext-prev-note-command',
			name: S.COMMAND_PREV_NOTE,
			callback: () => this.handlePrevNote()
		});

		this.addCommand({
			id: 'daily-notes-ext-next-note-command',
			name: S.COMMAND_NEXT_NOTE,
			callback: () => this.handleNextNote()
		});

		this.registerEvent(this.app.workspace.on('file-open', () => this.handleFileOpen()));
	}
}
